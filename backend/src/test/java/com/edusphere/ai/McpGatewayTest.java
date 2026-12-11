package com.edusphere.ai;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;

class McpGatewayTest {
 final UUID tenant=UUID.randomUUID();final String key="internal-test-key-01234567890123456789";
 final Jwt jwt=Jwt.withTokenValue("fixture-token").header("alg","RS256").subject("admin").build();
 @Test void disabledByDefaultAndUnsafeConfigurationFails(){
  var disabled=new McpGateway("","","",false,false);assertFalse(disabled.enabled(tenant));
  assertThrows(ResponseStatusException.class,()->disabled.call(tenant,jwt,"search_students",Map.of()));
  assertThrows(IllegalArgumentException.class,()->new McpGateway("http://remote.example",key,tenant.toString(),false,false));
  assertThrows(IllegalArgumentException.class,()->new McpGateway("https://remote.example/path",key,tenant.toString(),false,false));
 }
 @Test void negotiatesProtocolPropagatesCurrentSessionAndNeverRetriesAWrite() throws Exception {
  ObjectMapper json=new ObjectMapper();AtomicInteger calls=new AtomicInteger();
  var server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
  server.createContext("/",exchange->{
   calls.incrementAndGet();assertEquals("/mcp/"+tenant,exchange.getRequestURI().getPath());
   assertEquals("Bearer fixture-token",exchange.getRequestHeaders().getFirst("Authorization"));
   assertEquals(key,exchange.getRequestHeaders().getFirst("X-EduSphere-MCP-Key"));
   assertEquals("2025-11-25",exchange.getRequestHeaders().getFirst("MCP-Protocol-Version"));
   var request=json.readTree(exchange.getRequestBody().readAllBytes());String method=request.path("method").asString();
   if(method.equals("notifications/initialized")){exchange.sendResponseHeaders(202,-1);exchange.close();return;}
   Map<String,Object> result=method.equals("initialize")?Map.of("protocolVersion","2025-11-25","capabilities",Map.of("tools",Map.of()),"serverInfo",Map.of("name","fixture","version","1")):
    request.path("params").path("name").asString().equals("update_student_name")?Map.of("isError",true,"content",List.of(Map.of("type","text","text","private error not forwarded"))):Map.of("structuredContent",Map.of("rows",List.of()));
   byte[] bytes=json.writeValueAsString(Map.of("jsonrpc","2.0","id",request.path("id").asString(),"result",result)).getBytes(StandardCharsets.UTF_8);
   exchange.getResponseHeaders().set("Content-Type","application/json");exchange.sendResponseHeaders(200,bytes.length);exchange.getResponseBody().write(bytes);exchange.close();
  });server.start();
  try{
   var gateway=new McpGateway("http://127.0.0.1:"+server.getAddress().getPort(),key,tenant.toString(),true,false);
   assertEquals(Map.of("rows",List.of()),gateway.call(tenant,jwt,"search_students",Map.of("query","S01")));assertEquals(3,calls.get());
   var error=assertThrows(ResponseStatusException.class,()->gateway.call(tenant,jwt,"update_student_name",Map.of()));
   assertFalse(error.getReason().contains("private error"));assertEquals(6,calls.get());
  }finally{server.stop(0);}
 }
}
