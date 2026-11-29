package com.edusphere.school;
import com.edusphere.domain.*;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import java.util.function.Supplier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

/** Reconciliation only: this controller never initiates a refund or transfers money. */
@RestController @RequestMapping("/api/v1")
public class ProviderRefundController {
 private final JdbcTemplate db;private final TenantService scope;private final TransactionTemplate tx;private final PaymentMerchants merchants;
 public ProviderRefundController(JdbcTemplate db,TenantService scope,TransactionTemplate tx,PaymentMerchants merchants){this.db=db;this.scope=scope;this.tx=tx;this.merchants=merchants;}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static void exact(Map<String,String>b,String... fields){if(b==null||!b.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected fields");}
 private static ResponseStatusException conflict(String why){return new ResponseStatusException(HttpStatus.CONFLICT,why);}
 private <T>T operator(UUID t,String actor,Supplier<T> action){scope.operator(actor);return tx.execute(s->{one("select id from tenants where id=? for update",t);db.queryForObject("select set_config('edu.tenant',?,true)",String.class,t.toString());return action.get();});}
 private long number(Map<String,Object> row,String field){return ((Number)row.get(field)).longValue();}
 private Map<String,Object> online(UUID payment){return one("select p.id,p.invoice_id,p.reference,p.amount,h.merchant_account_reference from payments p join hosted_checkouts h on h.tenant_id=p.tenant_id and h.invoice_id=p.invoice_id and h.provider_payment=p.reference and h.amount=p.amount where p.id=? and h.kind='FEE' and h.status='PAID'",payment);}
 private ResponseEntity<?> list(int offset){if(offset<0||offset>100000)throw new IllegalArgumentException("Invalid offset");return ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,payment_id,provider_refund_id,amount,evidence_reference,status,requested_at,reviewed_at,posted_at,ledger_refund_id from provider_refund_requests order by id limit 100 offset ?",offset));}
 @GetMapping("/t/{t}/provider-refunds") public Object listAdmin(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestParam(defaultValue="0") int offset){return scope.inTenant(t,j.getSubject(),true,()->list(offset));}
 @GetMapping("/platform/tenants/{t}/provider-refunds") public Object listOperator(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestParam(defaultValue="0") int offset){return operator(t,j.getSubject(),()->list(offset));}
 @PostMapping("/t/{t}/provider-refunds") public Object request(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestBody Map<String,String>b){
  return scope.inTenant(t,j.getSubject(),true,()->{
   exact(b,"paymentId","providerRefundId","amountMinor","reason","evidenceReference");UUID payment=Rules.uuid(b.get("paymentId"));
   String refund=Rules.text(b.get("providerRefundId"),80),reason=Rules.text(b.get("reason"),500),evidence=Rules.text(b.get("evidenceReference"),160);
   if(!refund.matches("rfnd_[A-Za-z0-9]+")||!evidence.matches("[A-Za-z0-9_.:/-]{3,160}"))throw new IllegalArgumentException("Invalid reference");
   long amount=Rules.amount(Long.parseLong(Rules.text(b.get("amountMinor"),15)));var p=online(payment);if(amount>number(p,"amount"))throw conflict("Refund exceeds original payment");
   var rows=db.queryForList("select id,payment_id,amount,reason,evidence_reference from provider_refund_requests where provider_refund_id=?",refund);
   if(!rows.isEmpty()){var prior=rows.getFirst();if(payment.equals(prior.get("payment_id"))&&amount==number(prior,"amount")&&reason.equals(prior.get("reason"))&&evidence.equals(prior.get("evidence_reference")))return Map.of("id",prior.get("id"),"replayed",true);throw conflict("Refund reference already used");}
   UUID id=UUID.randomUUID();db.update("insert into provider_refund_requests(tenant_id,id,payment_id,provider_refund_id,amount,reason,evidence_reference,requested_by) values(?,?,?,?,?,?,?,?)",t,id,payment,refund,amount,reason,evidence,j.getSubject());scope.audit(t,j.getSubject(),"PROVIDER_REFUND_REVIEW_REQUESTED",id);return Map.of("id",id);
  });
 }
 @PostMapping("/platform/tenants/{t}/provider-refunds/{id}/review") public Object review(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return operator(t,j.getSubject(),()->{
   exact(b,"status","reason");String status=Rules.text(b.get("status"),20);if(!Set.of("APPROVED","REJECTED").contains(status))throw new IllegalArgumentException();
   var row=one("select status,requested_by from provider_refund_requests where id=?",id);if(j.getSubject().equals(row.get("requested_by")))throw TenantService.denied();
   if(!"PENDING".equals(row.get("status")))throw conflict("Refund already reviewed");
   db.update("update provider_refund_requests set status=?,reviewed_by=?,review_reason=?,reviewed_at=now() where id=?",status,j.getSubject(),Rules.text(b.get("reason"),500),id);scope.audit(t,j.getSubject(),"PROVIDER_REFUND_"+status,id);return Map.of("id",id);
  });
 }
 @PostMapping("/t/{t}/provider-refunds/{id}/reconcile") public Object reconcile(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id){
  return scope.inTenant(t,j.getSubject(),true,()->{
   var request=one("select * from provider_refund_requests where id=?",id);if("POSTED".equals(request.get("status")))return Map.of("id",id,"ledgerRefundId",request.get("ledger_refund_id"),"replayed",true);
   if(!"APPROVED".equals(request.get("status")))throw conflict("Independent refund approval required");
   UUID payment=(UUID)request.get("payment_id");var p=online(payment);String providerPayment=(String)p.get("reference"),refund=(String)request.get("provider_refund_id");long amount=number(request,"amount");
   var c=merchants.credentials(t,"FEE");if(!PaymentMerchants.sameAccount(c,p.get("merchant_account_reference"))||!providerPayment.matches("pay_[A-Za-z0-9]+"))throw conflict("Payment merchant mismatch");
   Map<?,?> verified;try{verified=PaymentMerchants.client(c).get().uri("/payments/{payment}/refunds/{refund}",providerPayment,refund).retrieve().body(Map.class);}catch(RuntimeException e){throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Provider verification unavailable");}
   if(!PaymentMerchants.refundMatches(verified,refund,providerPayment,amount))throw conflict("Refund not processed or does not match approved payment");
   var existing=db.queryForList("select id,payment_id,amount from offline_refunds where reference=?",refund);UUID ledger;
   if(!existing.isEmpty()){var prior=existing.getFirst();if(!payment.equals(prior.get("payment_id"))||amount!=number(prior,"amount"))throw conflict("Existing refund ledger conflicts with provider");ledger=(UUID)prior.get("id");}
   else{UUID invoice=(UUID)p.get("invoice_id");var i=one("select paid from invoices where id=? for update",invoice);long already=db.queryForObject("select coalesce(sum(amount),0) from offline_refunds where payment_id=?",Long.class,payment);long next=CompletionRules.refund(number(p,"amount"),already,number(i,"paid"),amount);
    ledger=UUID.randomUUID();db.update("insert into offline_refunds(tenant_id,id,payment_id,reference,amount,reason,actor) values(?,?,?,?,?,?,?)",t,ledger,payment,refund,amount,request.get("reason"),j.getSubject());db.update("update invoices set paid=? where id=?",next,invoice);scope.audit(t,j.getSubject(),"PROVIDER_REFUND_LEDGER_POSTED",ledger);}
   db.update("update provider_refund_requests set status='POSTED',ledger_refund_id=?,posted_by=?,posted_at=now() where id=?",ledger,j.getSubject(),id);scope.audit(t,j.getSubject(),"PROVIDER_REFUND_VERIFIED",id);return Map.of("id",id,"ledgerRefundId",ledger);
  });
 }
}
