package com.edusphere.school;
import com.edusphere.domain.ReleaseRules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.ObjectMapper;

/** Configuration only: merchant secrets never enter tenant tables, audit events, responses or record toString. */
@Service
public class PaymentMerchants {
 record Credential(String key,String secret,String webhook,String accountReference){
  boolean ready(){return !key.isBlank()&&!secret.isBlank()&&!webhook.isBlank();}
  @Override public String toString(){return "Credential[redacted]";}
 }
 private final Map<UUID,Credential> fees;private final Credential subscription;
 public PaymentMerchants(ObjectMapper json,@Value("${edusphere.fee-merchants-json:}") String configured,
   @Value("${edusphere.fee-merchant-tenant:}") String legacyTenant,@Value("${edusphere.fee-key:}") String fk,@Value("${edusphere.fee-secret:}") String fs,@Value("${edusphere.fee-webhook:}") String fw,
   @Value("${edusphere.subscription-key:}") String sk,@Value("${edusphere.subscription-secret:}") String ss,@Value("${edusphere.subscription-webhook:}") String sw){
  subscription=new Credential(sk,ss,sw,null);var out=new LinkedHashMap<UUID,Credential>();
  try{
   if(!configured.isBlank()){
    if(configured.length()>65536||!legacyTenant.isBlank()||!fk.isBlank()||!fs.isBlank()||!fw.isBlank())throw new IllegalArgumentException();
    Object raw=json.readValue(configured,Map.class);if(!(raw instanceof Map<?,?> merchants)||merchants.size()>50)throw new IllegalArgumentException();
    for(var item:merchants.entrySet()){
     if(!(item.getKey() instanceof String id)||!(item.getValue() instanceof Map<?,?> fields)||!fields.keySet().equals(Set.of("key","secret","webhook","accountReference")))throw new IllegalArgumentException();
     UUID tenant=UUID.fromString(id);if(!tenant.toString().equals(id))throw new IllegalArgumentException();
     String key=field(fields,"key"),secret=field(fields,"secret"),webhook=field(fields,"webhook"),account=field(fields,"accountReference");
     if(!account.matches("[A-Za-z0-9_-]{3,80}")||out.putIfAbsent(tenant,new Credential(key,secret,webhook,account))!=null)throw new IllegalArgumentException();
    }
   }else if(!legacyTenant.isBlank()){
    var legacy=new Credential(fk,fs,fw,null);if(legacy.ready())out.put(UUID.fromString(legacyTenant),legacy);
   }
   var keys=new HashSet<String>();var hooks=new HashSet<String>();var accounts=new HashSet<String>();
   if(subscription.ready()){keys.add(subscription.key());hooks.add(subscription.webhook());}
   for(var c:out.values())if(!keys.add(c.key())||!hooks.add(c.webhook())||c.accountReference()!=null&&!accounts.add(c.accountReference()))throw new IllegalArgumentException();
  }catch(RuntimeException e){throw new IllegalStateException("Invalid or overlapping payment merchant configuration");}
  fees=Map.copyOf(out);
 }
 private static String field(Map<?,?> fields,String name){if(!(fields.get(name) instanceof String value)||value.isBlank()||value.length()>1024||!value.equals(value.strip()))throw new IllegalArgumentException();return value;}
 Credential credentials(UUID tenant,String kind){
  Credential c=switch(kind){case "FEE"->fees.get(tenant);case "SUBSCRIPTION"->subscription;default->null;};
  if(c==null||!c.ready())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Merchant checkout not configured");return c;
 }
 UUID verifyWebhook(String kind,byte[] raw,String signature){
  if("SUBSCRIPTION".equals(kind)){if(!subscription.ready()||!ReleaseRules.validSignature(raw,subscription.webhook(),signature))throw TenantService.denied();return null;}
  if(!"FEE".equals(kind))throw TenantService.denied();UUID matched=null;
  for(var entry:fees.entrySet())if(ReleaseRules.validSignature(raw,entry.getValue().webhook(),signature)){if(matched!=null)throw TenantService.denied();matched=entry.getKey();}
  if(matched==null)throw TenantService.denied();return matched;
 }
 static boolean sameAccount(Credential credential,Object pinned){return pinned==null||Objects.equals(credential.accountReference(),pinned);}
 static RestClient client(Credential c){var factory=new SimpleClientHttpRequestFactory();factory.setConnectTimeout(Duration.ofSeconds(5));factory.setReadTimeout(Duration.ofSeconds(15));return RestClient.builder().baseUrl("https://api.razorpay.com/v1").requestFactory(factory).defaultHeaders(h->h.setBasicAuth(c.key(),c.secret())).build();}
 static long minor(Object value){if(!(value instanceof Number number))return -1;try{return new java.math.BigDecimal(number.toString()).longValueExact();}catch(RuntimeException e){return -1;}}
 static boolean refundMatches(Map<?,?> refund,String refundId,String payment,long amount){return refund!=null&&refundId.equals(refund.get("id"))&&payment.equals(refund.get("payment_id"))&&"refund".equals(refund.get("entity"))&&"INR".equals(refund.get("currency"))&&"processed".equals(refund.get("status"))&&amount>0&&minor(refund.get("amount"))==amount;}
}
