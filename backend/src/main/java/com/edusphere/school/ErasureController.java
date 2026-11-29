package com.edusphere.school;
import com.edusphere.domain.Rules;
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

@RestController @RequestMapping("/api/v1")
public class ErasureController {
 private final JdbcTemplate db;private final TenantService scope;private final TransactionTemplate tx;
 public ErasureController(JdbcTemplate db,TenantService scope,TransactionTemplate tx){this.db=db;this.scope=scope;this.tx=tx;}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static void exact(Map<String,String>b,String... fields){if(b==null||!b.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected fields");}
 private static ResponseStatusException conflict(String why){return new ResponseStatusException(HttpStatus.CONFLICT,why);}
 private static String evidence(String value){String v=Rules.text(value,160);if(!v.matches("[A-Za-z0-9_.:/-]{3,160}"))throw new IllegalArgumentException("Opaque evidence reference required");return v;}
 private void noHold(){if(db.queryForObject("select count(*) from retention_holds where released_at is null",Long.class)>0)throw conflict("Active retention hold");}
 private <T>T operator(UUID t,String actor,Supplier<T> action){scope.operator(actor);return tx.execute(s->{one("select id from tenants where id=? for update",t);db.queryForObject("select set_config('edu.tenant',?,true)",String.class,t.toString());return action.get();});}
 private ResponseEntity<?> list(){return ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,privacy_request_id,outcome,evidence_reference,status,requested_at,reviewed_at,completed_at from erasure_cases order by requested_at desc,id limit 200"));}
 @GetMapping("/t/{t}/erasure-cases") public Object listAdmin(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){return scope.inTenant(t,j.getSubject(),true,this::list);}
 @GetMapping("/platform/tenants/{t}/erasure-cases") public Object listOperator(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){return operator(t,j.getSubject(),this::list);}
 @PostMapping("/t/{t}/erasure-cases") public Object request(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestBody Map<String,String>b){
  return scope.inTenant(t,j.getSubject(),true,()->{
   exact(b,"privacyRequestId","outcome","reason","evidenceReference");UUID pr=Rules.uuid(b.get("privacyRequestId"));
   String outcome=Rules.text(b.get("outcome"),40),why=Rules.text(b.get("reason"),500),ref=evidence(b.get("evidenceReference"));
   if(!Set.of("RETAINED","EXTERNAL_ERASURE_VERIFIED").contains(outcome))throw new IllegalArgumentException("Invalid outcome");
   var req=one("select kind,status from privacy_requests where id=?",pr);
   if(!"ERASURE".equals(req.get("kind")))throw conflict("Not an erasure request");
   var old=db.queryForList("select id,outcome,reason,evidence_reference from erasure_cases where privacy_request_id=? and status<>'REJECTED'",pr);
   if(!old.isEmpty()){var row=old.getFirst();if(outcome.equals(row.get("outcome"))&&why.equals(row.get("reason"))&&ref.equals(row.get("evidence_reference")))return Map.of("id",row.get("id"),"replayed",true);throw conflict("Open erasure case exists");}
   if(!"IN_REVIEW".equals(req.get("status")))throw conflict("Request must be in review");noHold();
   UUID id=UUID.randomUUID();db.update("insert into erasure_cases(tenant_id,id,privacy_request_id,outcome,reason,evidence_reference,requested_by) values(?,?,?,?,?,?,?)",t,id,pr,outcome,why,ref,j.getSubject());
   scope.audit(t,j.getSubject(),"ERASURE_REVIEW_REQUESTED",id);return Map.of("id",id);
  });
 }
 @PostMapping("/platform/tenants/{t}/erasure-cases/{id}/review") public Object review(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return operator(t,j.getSubject(),()->{
   exact(b,"status","reason");String status=Rules.text(b.get("status"),20),why=Rules.text(b.get("reason"),500);
   if(!Set.of("APPROVED","REJECTED").contains(status))throw new IllegalArgumentException("Invalid status");
   var row=one("select status,requested_by from erasure_cases where id=?",id);if(j.getSubject().equals(row.get("requested_by")))throw TenantService.denied();
   if(!"PENDING".equals(row.get("status")))throw conflict("Case already reviewed");if("APPROVED".equals(status))noHold();
   db.update("update erasure_cases set status=?,reviewed_by=?,review_reason=?,reviewed_at=now() where id=?",status,j.getSubject(),why,id);
   scope.audit(t,j.getSubject(),"ERASURE_"+status,id);return Map.of("id",id);
  });
 }
 @PostMapping("/t/{t}/erasure-cases/{id}/complete") public Object complete(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return scope.inTenant(t,j.getSubject(),true,()->{
   exact(b,"completionReference");String ref=evidence(b.get("completionReference"));var row=one("select status,privacy_request_id,completion_reference from erasure_cases where id=?",id);
   if("RESOLVED".equals(row.get("status"))){if(ref.equals(row.get("completion_reference")))return Map.of("id",id,"replayed",true);throw conflict("Case already resolved");}
   if(!"APPROVED".equals(row.get("status")))throw conflict("Independent approval required");noHold();
   if(db.update("update privacy_requests set status='RESOLVED' where id=? and kind='ERASURE' and status='IN_REVIEW'",row.get("privacy_request_id"))!=1)throw conflict("Privacy request not in review");
   db.update("update erasure_cases set status='RESOLVED',completion_reference=?,completed_by=?,completed_at=now() where id=?",ref,j.getSubject(),id);
   scope.audit(t,j.getSubject(),"ERASURE_OUTCOME_RECORDED",id);return Map.of("id",id);
  });
 }
}
