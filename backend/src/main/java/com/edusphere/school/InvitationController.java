package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.security.ManagedInvitationProvider;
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

@RestController
@RequestMapping("/api/v1")
public class InvitationController {
 private static final org.slf4j.Logger LOG=org.slf4j.LoggerFactory.getLogger(InvitationController.class);
 private final JdbcTemplate db;private final TenantService scope;private final TransactionTemplate tx;private final ManagedInvitationProvider provider;
 public InvitationController(JdbcTemplate db,TenantService scope,TransactionTemplate tx,ManagedInvitationProvider provider){this.db=db;this.scope=scope;this.tx=tx;this.provider=provider;}
 private static void exact(Map<String,String> body,String... fields){if(body==null||!body.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected fields");}
 private static ResponseStatusException conflict(){return new ResponseStatusException(HttpStatus.CONFLICT,"Invitation requires review");}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Invitation not found");return rows.getFirst();}
 private <T>T operator(UUID tenant,String actor,Supplier<T> action){scope.operator(actor);return tx.execute(s->{one("select id from tenants where id=? for update",tenant);db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());return action.get();});}
 @GetMapping("/t/{t}/identity-invitations") public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){return scope.inTenant(t,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,email,role,evidence_ref,state,requested_at,reviewed_at,reconciliation_reference from identity_invitations order by requested_at desc,id limit 200")));}
 @GetMapping("/platform/tenants/{t}/identity-invitations") public ResponseEntity<?> operatorList(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){return operator(t,j.getSubject(),()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,email,role,evidence_ref,state,requested_by,requested_at,reviewed_at,reconciliation_reference from identity_invitations order by requested_at desc,id limit 200")));}
 @PostMapping("/t/{t}/identity-invitations") public Object submit(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestBody Map<String,String> body){
  return scope.inTenant(t,j.getSubject(),true,()->{
   exact(body,"email","role","evidenceReference");String email=Rules.text(body.get("email"),254).toLowerCase(Locale.ROOT),role=Rules.text(body.get("role"),20),evidence=Rules.text(body.get("evidenceReference"),160);
   if(!email.matches("[A-Za-z0-9.!#$%&'*+/=?^_\u0060{|}~-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+")||!Set.of("TEACHER","PARENT","STUDENT").contains(role)||!evidence.matches("[A-Za-z0-9_.:/-]{3,160}"))throw new IllegalArgumentException("Invalid invitation");
   UUID id=UUID.randomUUID();db.update("insert into identity_invitations(tenant_id,id,email,role,evidence_ref,requested_by) values(?,?,?,?,?,?)",t,id,email,role,evidence,j.getSubject());scope.audit(t,j.getSubject(),"IDENTITY_INVITATION_REQUESTED",id);return Map.of("id",id);
  });
 }
 @PostMapping("/t/{t}/identity-invitations/{id}/cancel") public Object cancel(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id){return scope.inTenant(t,j.getSubject(),true,()->{
  one("select id from identity_invitations where id=?",id);if(db.update("update identity_invitations set state='CANCELLED',reviewed_by=?,reviewed_at=now() where id=? and state='PENDING'",j.getSubject(),id)!=1)throw conflict();
  scope.audit(t,j.getSubject(),"IDENTITY_INVITATION_CANCELLED",id);return Map.of("id",id);
 });}
 @PostMapping("/platform/tenants/{t}/identity-invitations/{id}/send") public Object send(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id){
  String actor=j.getSubject();scope.operator(actor);
  if(!provider.enabled())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Managed invitation provider disabled");
  // Reserve before network I/O; never retry an uncertain send or attach an existing email account.
  var request=operator(t,actor,()->{
   var row=one("select email,role,state,requested_by from identity_invitations where id=?",id);
   if(!"PENDING".equals(row.get("state"))||actor.equals(row.get("requested_by")))throw conflict();
   if(!Rules.active((String)one("select status from tenants where id=?",t).get("status")))throw conflict();
   db.update("update identity_invitations set state='SENDING',reviewed_by=?,reviewed_at=now() where id=?",actor,id);
   scope.audit(t,actor,"IDENTITY_INVITATION_RESERVED",id);return row;
  });
  // Reacquire the tenant lock before provider dispatch. Suspension that wins the lock prevents the send.
  // Keep SENDING committed separately so an interrupted transaction is never blindly retried.
  try{return operator(t,actor,()->{
   if(!Rules.active((String)one("select status from tenants where id=?",t).get("status")))throw conflict();
   if(!"SENDING".equals(one("select state from identity_invitations where id=?",id).get("state")))throw conflict();
   String subject=provider.invite((String)request.get("email"));
   if(db.queryForObject("select count(*) from memberships where tenant_id=? and subject=?",Long.class,t,subject)>0)throw conflict();
   if(db.update("update identity_invitations set state='PROVISIONED',provider_subject=? where id=? and state='SENDING'",subject,id)!=1)throw conflict();
   db.update("insert into memberships(tenant_id,subject,role,active) values(?,?,?,true)",t,subject,request.get("role"));
   scope.audit(t,actor,"IDENTITY_INVITATION_PROVISIONED",id);return Map.of("id",id,"state","PROVISIONED");
  });}catch(RuntimeException e){
   LOG.warn("Invitation requires reconciliation tenant={} invitation={} category={}",t,id,e.getClass().getSimpleName());
   markReview(t,actor,id);throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Invitation outcome requires reconciliation");
  }
 }
 @PostMapping("/platform/tenants/{t}/identity-invitations/{id}/resolve")
 public Object resolve(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id,@RequestBody Map<String,String> body){
  String actor=j.getSubject();
  return operator(t,actor,()->{
   exact(body,"outcome","evidenceReference");
   if(!"VERIFIED_NO_ACTIVE_PROVIDER_ACCOUNT".equals(body.get("outcome")))throw new IllegalArgumentException("Verify provider outcome before cancelling");
   String evidence=Rules.text(body.get("evidenceReference"),160);
   if(!evidence.matches("[A-Za-z0-9_.:/-]{3,160}"))throw new IllegalArgumentException("Invalid evidence reference");
   var row=one("select requested_by from identity_invitations where id=?",id);
   if(actor.equals(row.get("requested_by")))throw TenantService.denied();
   // Operator must verify no active external account remains, including delayed provider responses.
   // This never attaches an existing identity and never automatically sends a replacement.
   if(db.update("update identity_invitations set state='CANCELLED',reviewed_by=?,reviewed_at=now(),reconciliation_reference=? where id=? and (state='REVIEW' or (state='SENDING' and reviewed_at<now()-interval '10 minutes'))",actor,evidence,id)!=1)throw conflict();
   scope.audit(t,actor,"IDENTITY_INVITATION_RECONCILED",id);return Map.of("id",id,"state","CANCELLED");
  });
 }
 private void markReview(UUID t,String actor,UUID id){operator(t,actor,()->{if(db.update("update identity_invitations set state='REVIEW' where id=? and state='SENDING'",id)==1)scope.audit(t,actor,"IDENTITY_INVITATION_REVIEW",id);return null;});}
}
