package com.edusphere.ai;

import java.net.URI;
import java.net.http.*;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.Flow;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/** Private JSON-response MCP binding to our pinned stateless server, never an arbitrary URL. */
@Component
public class McpGateway {
 private static final String VERSION="2025-11-25";
 private final URI origin;
 private final String key;
 private final Set<UUID> tenants;
 private final boolean writes;
 private final ObjectMapper json=new ObjectMapper();
 private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).followRedirects(HttpClient.Redirect.NEVER).build();
 public McpGateway(@Value("${edusphere.mcp-origin:}") String origin,@Value("${edusphere.mcp-shared-key:}") String key,
  @Value("${edusphere.mcp-tenants:}") String tenants,@Value("${edusphere.mcp-writes:false}") boolean writes,
  @Value("${edusphere.mcp-insecure-http:false}") boolean insecure){
  this.origin=origin.isBlank()?null:URI.create(origin);
  if(this.origin!=null){
   boolean loopback=Set.of("localhost","127.0.0.1","[::1]").contains(Objects.toString(this.origin.getHost(),""));
   if(this.origin.getHost()==null||this.origin.getUserInfo()!=null||this.origin.getQuery()!=null||this.origin.getFragment()!=null||
    !(this.origin.getPath().isEmpty()||this.origin.getPath().equals("/"))||
    !("https".equals(this.origin.getScheme())||("http".equals(this.origin.getScheme())&&(loopback||insecure)))||!key.matches("[\\x21-\\x7e]{32,256}"))throw new IllegalArgumentException("Invalid internal MCP configuration");
  }
  this.key=key;this.writes=writes;
  var ids=new HashSet<UUID>();for(String id:tenants.split(","))if(!id.isBlank())ids.add(UUID.fromString(id.strip()));this.tenants=Set.copyOf(ids);
 }
 public boolean enabled(UUID tenant){return origin!=null&&tenants.contains(tenant);}
 public boolean writesEnabled(UUID tenant){return enabled(tenant)&&writes;}
 public Map<String,Object> call(UUID tenant,Jwt jwt,String tool,Map<String,Object> arguments){
  if(!enabled(tenant))throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"School record tools are not enabled for this organization");
  try{
   Map<String,Object> init=rpc(tenant,jwt,"initialize",Map.of("protocolVersion",VERSION,"capabilities",Map.of(),"clientInfo",Map.of("name","edusphere-assistant","version","0.2.0")),false);
   if(!VERSION.equals(init.get("protocolVersion")))throw new IllegalStateException();
   rpc(tenant,jwt,"notifications/initialized",Map.of(),true);
   var result=rpc(tenant,jwt,"tools/call",Map.of("name",tool,"arguments",arguments),false);
   if(Boolean.TRUE.equals(result.get("isError")))throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"School record request failed. Refresh the record before preparing another update.");
   if(!(result.get("structuredContent") instanceof Map<?,?> data))throw new IllegalStateException();
   var out=new LinkedHashMap<String,Object>();for(var entry:data.entrySet())out.put((String)entry.getKey(),entry.getValue());return out;
  }catch(ResponseStatusException e){throw e;}
  catch(InterruptedException e){Thread.currentThread().interrupt();throw unavailable();}
  catch(Exception e){throw unavailable();}
 }
 private static ResponseStatusException unavailable(){return new ResponseStatusException(HttpStatus.BAD_GATEWAY,"School record service unavailable. If an update was submitted, refresh the record before trying again.");}
 private Map<String,Object> rpc(UUID tenant,Jwt jwt,String method,Map<String,Object> params,boolean notification) throws Exception {
  String id=UUID.randomUUID().toString();var body=new LinkedHashMap<String,Object>();body.put("jsonrpc","2.0");
  if(!notification)body.put("id",id);body.put("method",method);body.put("params",params);
  var request=HttpRequest.newBuilder(origin.resolve("/mcp/"+tenant)).timeout(Duration.ofSeconds(8))
   .header("Authorization","Bearer "+jwt.getTokenValue()).header("X-EduSphere-MCP-Key",key)
   .header("MCP-Protocol-Version",VERSION).header("Accept","application/json, text/event-stream").header("Content-Type","application/json")
   .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
  var future=http.sendAsync(request,info->new BoundedBody());
  HttpResponse<byte[]> response;
  try{response=future.get(8,TimeUnit.SECONDS);}catch(Exception e){future.cancel(true);throw e;}
   if(response.statusCode()==401||response.statusCode()==403)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"School record access denied");
   if(notification){if(response.statusCode()!=202)throw new IllegalStateException();return Map.of();}
   if(response.statusCode()!=200||!response.headers().firstValue("Content-Type").orElse("").startsWith("application/json"))throw new IllegalStateException();
   byte[] bytes=response.body();
   Map<String,Object> message=json.readValue(new String(bytes,StandardCharsets.UTF_8),new TypeReference<Map<String,Object>>(){});
   if(!"2.0".equals(message.get("jsonrpc"))||!id.equals(message.get("id"))||message.containsKey("error")||!(message.get("result") instanceof Map<?,?> result))throw new IllegalStateException();
   var out=new LinkedHashMap<String,Object>();for(var entry:result.entrySet())out.put((String)entry.getKey(),entry.getValue());return out;
 }
 private static final class BoundedBody implements HttpResponse.BodySubscriber<byte[]> {
  private final HttpResponse.BodySubscriber<byte[]> delegate=HttpResponse.BodySubscribers.ofByteArray();
  private Flow.Subscription subscription;private int size;private boolean failed;
  public CompletionStage<byte[]> getBody(){return delegate.getBody();}
  public void onSubscribe(Flow.Subscription subscription){this.subscription=subscription;delegate.onSubscribe(subscription);}
  public void onNext(List<ByteBuffer> buffers){
   if(failed)return;
   for(ByteBuffer buffer:buffers){size+=buffer.remaining();if(size>262144){failed=true;subscription.cancel();delegate.onError(new IOException("MCP response too large"));return;}}
   delegate.onNext(buffers);
  }
  public void onError(Throwable error){if(!failed){failed=true;delegate.onError(error);}}
  public void onComplete(){if(!failed)delegate.onComplete();}
 }
}
