package com.edusphere.school;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@RestController
@RequestMapping("/api/v1/t/{tenant}/notifications")
public class NotificationController {
 private final JdbcTemplate db;private final TenantService scope;
 public NotificationController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 @GetMapping public Object list(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){return scope.inTenant(tenant,jwt.getSubject(),false,()->db.queryForList("select id,kind,created_at,read_at from user_notifications where subject=? order by created_at desc,id limit 200",jwt.getSubject()));}
 @PutMapping("/{key}/read") public Object read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID key){return scope.inTenant(tenant,jwt.getSubject(),false,()->{if(db.update("update user_notifications set read_at=coalesce(read_at,now()) where id=? and subject=?",key,jwt.getSubject())!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Notification not found");return Map.of("id",key);});}
 // External delivery stays disabled unless the recipient explicitly opts in.
 // These preferences alone do not verify contact ownership or legal consent.
 @GetMapping("/preferences") public Object preferences(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  String actor=jwt.getSubject();return scope.inTenant(tenant,actor,false,()->{
   var result=new LinkedHashMap<String,Boolean>();for(String channel:List.of("EMAIL","SMS","PUSH"))result.put(channel,false);
   for(var row:db.queryForList("select channel,enabled from notification_preferences where subject=?",actor))result.put((String)row.get("channel"),(Boolean)row.get("enabled"));
   return org.springframework.http.ResponseEntity.ok().header("Cache-Control","no-store").body(result);
  });
 }
 @GetMapping("/deliveries") public Object deliveries(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  return scope.inTenant(tenant,jwt.getSubject(),false,()->org.springframework.http.ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,notification_id,channel,state,attempts,created_at,finished_at from notification_deliveries where subject=? order by created_at desc,id limit 200",jwt.getSubject())));
 }
 @PutMapping("/preferences/{channel}") public Object preference(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String channel,@RequestBody Map<String,Object> body){
  String actor=jwt.getSubject();return scope.inTenant(tenant,actor,false,()->{
   if(!Set.of("EMAIL","SMS","PUSH").contains(channel)||body==null||body.size()!=1||!(body.get("enabled") instanceof Boolean enabled))throw new IllegalArgumentException("Expected supported channel and boolean enabled");
   // Store explicit choices, including opt-out; repeated identical requests do not change the timestamp or append another audit event.
   int changed=db.update("insert into notification_preferences(tenant_id,subject,channel,enabled) values(?,?,?,?) on conflict(tenant_id,subject,channel) do update set enabled=excluded.enabled,updated_at=now() where notification_preferences.enabled is distinct from excluded.enabled",tenant,actor,channel,enabled);
   if(!enabled)db.update("update notification_deliveries set state='CANCELLED',finished_at=now() where subject=? and channel=? and state in ('PENDING','RETRY','SENDING')",actor,channel);
   if(changed==1)scope.audit(tenant,actor,"NOTIFICATION_PREFERENCE_"+channel+(enabled?"_ENABLED":"_DISABLED"),tenant);
   return org.springframework.http.ResponseEntity.ok().header("Cache-Control","no-store").body(Map.of("channel",channel,"enabled",enabled));
  });
 }

}
