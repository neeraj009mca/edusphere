package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.util.*;
import java.util.function.Supplier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController
@RequestMapping("/api/v1")
public class BillingControlsController {
 private final JdbcTemplate db;private final TenantService scope;private final TransactionTemplate tx;
 public BillingControlsController(JdbcTemplate db,TenantService scope,TransactionTemplate tx){this.db=db;this.scope=scope;this.tx=tx;}
 private static void exact(Map<String,String> body,String... fields){if(body==null||!body.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected fields");}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object...args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private <T>T operator(UUID tenant,String actor,Supplier<T> action){scope.operator(actor);return tx.execute(s->{one("select id from tenants where id=? for update",tenant);db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());return action.get();});}
 private Map<String,Object> audit(UUID t,String actor,String event,UUID id){scope.audit(t,actor,event,id);return Map.of("id",id);}
 @GetMapping("/t/{t}/merchant-onboarding") public Object merchants(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){
  return scope.inTenant(t,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,provider,account_reference,evidence_reference,status,requested_at,reviewed_at from merchant_onboarding order by requested_at desc,id limit 100")));
 }
 @PostMapping("/t/{t}/merchant-onboarding") public Object submit(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestBody Map<String,String> body){
  return scope.inTenant(t,j.getSubject(),true,()->{
   exact(body,"accountReference","evidenceReference");String account=Rules.text(body.get("accountReference"),80),evidence=Rules.text(body.get("evidenceReference"),160);
   if(!account.matches("[A-Za-z0-9_-]{3,80}")||!evidence.matches("[A-Za-z0-9_.:/-]{3,160}"))throw new IllegalArgumentException("Invalid reference");
   UUID id=UUID.randomUUID();db.update("insert into merchant_onboarding(tenant_id,id,provider,account_reference,evidence_reference,requested_by) values(?,?,'RAZORPAY',?,?,?)",t,id,account,evidence,j.getSubject());return audit(t,j.getSubject(),"MERCHANT_ONBOARDING_REQUESTED",id);
  });
 }
 @GetMapping("/platform/tenants/{t}/merchant-onboarding") public Object merchantReview(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){
  return operator(t,j.getSubject(),()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,provider,account_reference,evidence_reference,status,requested_by,requested_at,reviewed_at from merchant_onboarding order by requested_at desc,id limit 100")));
 }
 @PutMapping("/platform/tenants/{t}/merchant-onboarding/{id}") public Object review(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id,@RequestBody Map<String,String> body){
  return operator(t,j.getSubject(),()->{
   exact(body,"status","reason");String next=Rules.text(body.get("status"),20),why=Rules.text(body.get("reason"),500);
   if(!Set.of("APPROVED","REJECTED","REVOKED").contains(next))throw new IllegalArgumentException("Invalid status");
   var row=one("select status,requested_by from merchant_onboarding where id=?",id);String current=(String)row.get("status");
   if(j.getSubject().equals(row.get("requested_by")))throw TenantService.denied();
   if(!(current.equals("PENDING")&&Set.of("APPROVED","REJECTED").contains(next))&&!(current.equals("APPROVED")&&next.equals("REVOKED")))throw conflict("Invalid merchant transition");
   db.update("update merchant_onboarding set status=?,review_reason=?,reviewed_by=?,reviewed_at=now() where id=?",next,why,j.getSubject(),id);if("REVOKED".equals(next)){for(var pending:db.queryForList("update hosted_checkouts set status='REVIEW' where kind='FEE' and status='PENDING' returning id"))scope.audit(t,j.getSubject(),"CHECKOUT_REVIEW_ON_REVOCATION",(UUID)pending.get("id"));}return audit(t,j.getSubject(),"MERCHANT_"+next,id);
  });
 }
 @GetMapping("/t/{t}/subscription/periods") public Object periods(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){
  return scope.inTenant(t,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,plan_id,starts_on,ends_on,grace_until,amount_minor,reference,receipt_id,case when (now() at time zone 'Asia/Kolkata')::date<starts_on then 'SCHEDULED' when receipt_id is not null and (now() at time zone 'Asia/Kolkata')::date<ends_on then 'PAID' when receipt_id is not null then 'ENDED' when (now() at time zone 'Asia/Kolkata')::date<ends_on then 'DUE' when (now() at time zone 'Asia/Kolkata')::date<=grace_until then 'GRACE' else 'EXPIRED' end status from subscription_periods order by starts_on desc,id limit 200")));
 }
 @PostMapping("/platform/tenants/{t}/subscription/periods") public Object period(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestBody Map<String,String> body){
  return operator(t,j.getSubject(),()->{
   exact(body,"planId","startsOn","graceDays","reference");UUID plan=Rules.uuid(body.get("planId"));LocalDate start=Rules.date(body.get("startsOn")),end=start.plusMonths(1);int grace=Integer.parseInt(Rules.text(body.get("graceDays"),2));if(grace<0||grace>30)throw new IllegalArgumentException("Invalid grace");
   String reference=Rules.text(body.get("reference"),80);long amount=((Number)one("select monthly_minor from subscription_plan_versions where id=?",plan).get("monthly_minor")).longValue();
   var old=db.queryForList("select id,plan_id,starts_on,grace_until from subscription_periods where reference=?",reference);
   if(!old.isEmpty()){var r=old.getFirst();if(plan.equals(r.get("plan_id"))&&start.toString().equals(r.get("starts_on").toString())&&end.plusDays(grace).toString().equals(r.get("grace_until").toString()))return Map.of("id",r.get("id"),"replayed",true);throw conflict("Reference already used");}
   if(db.queryForObject("select count(*) from subscription_periods where starts_on<? and ends_on>?",Long.class,end,start)>0)throw conflict("Billing period overlaps");
   UUID id=UUID.randomUUID();db.update("insert into subscription_periods(tenant_id,id,plan_id,starts_on,ends_on,grace_until,amount_minor,reference,created_by) values(?,?,?,?,?,?,?,?,?)",t,id,plan,start,end,end.plusDays(grace),amount,reference,j.getSubject());return audit(t,j.getSubject(),"SUBSCRIPTION_PERIOD_CREATED",id);
  });
 }
 @PostMapping("/platform/tenants/{t}/subscription/periods/{id}/allocate") public Object allocate(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id,@RequestBody Map<String,String> body){
  return operator(t,j.getSubject(),()->{
   exact(body,"receiptId");UUID receipt=Rules.uuid(body.get("receiptId"));var r=one("select plan_id,amount_minor,receipt_id,starts_on,ends_on,grace_until from subscription_periods where id=?",id);
   if(receipt.equals(r.get("receipt_id")))return Map.of("id",id,"replayed",true);
   if(r.get("receipt_id")!=null)throw conflict("Period already allocated");
   var paid=one("select plan_id,amount,(paid_at at time zone 'Asia/Kolkata')::date paid_on from subscription_receipts where id=?",receipt);
   if(!r.get("plan_id").equals(paid.get("plan_id"))||((Number)r.get("amount_minor")).longValue()!=((Number)paid.get("amount")).longValue())throw conflict("Receipt does not match period");
   LocalDate paidOn=LocalDate.parse(paid.get("paid_on").toString()),earliest=LocalDate.parse(r.get("starts_on").toString()).minusDays(7),latest=LocalDate.parse(r.get("grace_until").toString());
   if(paidOn.isBefore(earliest)||paidOn.isAfter(latest))throw conflict("Receipt outside billing window");
   db.update("update subscription_periods set receipt_id=?,allocated_by=?,allocated_at=now() where id=?",receipt,j.getSubject(),id);return audit(t,j.getSubject(),"SUBSCRIPTION_RECEIPT_ALLOCATED",id);
  });
 }
}
