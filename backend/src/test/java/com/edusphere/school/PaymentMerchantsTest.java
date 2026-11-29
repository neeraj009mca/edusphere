package com.edusphere.school;
import com.edusphere.domain.ReleaseRules;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
class PaymentMerchantsTest {
 private static final UUID A=UUID.fromString("00000000-0000-4000-8000-000000000001"),B=UUID.fromString("00000000-0000-4000-8000-000000000002");
 private static String config(String bHook){return "{\""+A+"\":{\"key\":\"keyA\",\"secret\":\"secretA\",\"webhook\":\"hookA\",\"accountReference\":\"acct_A\"},\""+B+"\":{\"key\":\"keyB\",\"secret\":\"secretB\",\"webhook\":\""+bHook+"\",\"accountReference\":\"acct_B\"}}";}
 private static PaymentMerchants multi(String hook){return new PaymentMerchants(new ObjectMapper(),config(hook),"","","","","subKey","subSecret","subHook");}
 @Test void isolatesMerchantCredentialsAndWebhook(){var m=multi("hookB");assertEquals("acct_A",m.credentials(A,"FEE").accountReference());assertEquals("acct_B",m.credentials(B,"FEE").accountReference());assertThrows(ResponseStatusException.class,()->m.credentials(UUID.randomUUID(),"FEE"));byte[] event="synthetic".getBytes(StandardCharsets.UTF_8);assertEquals(A,m.verifyWebhook("FEE",event,ReleaseRules.hmac(event,"hookA")));assertEquals(B,m.verifyWebhook("FEE",event,ReleaseRules.hmac(event,"hookB")));assertNull(m.verifyWebhook("SUBSCRIPTION",event,ReleaseRules.hmac(event,"subHook")));assertThrows(ResponseStatusException.class,()->m.verifyWebhook("FEE",event,ReleaseRules.hmac(event,"subHook")));assertFalse(PaymentMerchants.sameAccount(m.credentials(A,"FEE"),"acct_B"));assertFalse(m.credentials(A,"FEE").toString().contains("secretA"));}
 @Test void duplicateWebhookFailsClosed(){assertThrows(IllegalStateException.class,()->multi("hookA"));}
 @Test void legacySingleMerchantRetained(){var m=new PaymentMerchants(new ObjectMapper(),"",A.toString(),"key","secret","hook","","","");assertTrue(m.credentials(A,"FEE").ready());assertThrows(ResponseStatusException.class,()->m.credentials(B,"FEE"));}
 @Test void refundMustMatchProcessedProviderRecord(){var m=new HashMap<String,Object>(Map.of("id","rfnd_1","payment_id","pay_1","entity","refund","currency","INR","status","processed","amount",100));assertTrue(PaymentMerchants.refundMatches(m,"rfnd_1","pay_1",100));assertFalse(PaymentMerchants.refundMatches(m,"rfnd_1","pay_2",100));m.put("status","pending");assertFalse(PaymentMerchants.refundMatches(m,"rfnd_1","pay_1",100));m.put("status","processed");m.put("amount",100.5);assertFalse(PaymentMerchants.refundMatches(m,"rfnd_1","pay_1",100));}
}
