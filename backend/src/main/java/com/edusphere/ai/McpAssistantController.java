package com.edusphere.ai;

import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/t/{tenant}/ai/records")
public class McpAssistantController {
 private final TenantService scope;
 private final McpGateway mcp;
 private final Clock clock;
 private final Map<UUID,Pending> pending=new LinkedHashMap<>();
 private record Pending(UUID tenant,String subject,UUID student,String previousName,String name,Instant expires){}
 public record Query(String tool,Map<String,Object> arguments){}
 public record Change(UUID studentId,String name){}
 public record Confirm(UUID confirmationId){}
 @org.springframework.beans.factory.annotation.Autowired
 public McpAssistantController(TenantService scope,McpGateway mcp){this(scope,mcp,Clock.systemUTC());}
 McpAssistantController(TenantService scope,McpGateway mcp,Clock clock){this.scope=scope;this.mcp=mcp;this.clock=clock;}
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 private void authorize(UUID tenant,Jwt jwt){scope.inTenant(tenant,jwt.getSubject(),true,()->true);}
 private void requireEnabled(UUID tenant){if(!mcp.enabled(tenant))throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"School record tools are not enabled for this organization");}
 @GetMapping("/capabilities") public ResponseEntity<?> capabilities(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->ok(Map.of("enabled",mcp.enabled(tenant),"writesEnabled",mcp.writesEnabled(tenant))));
 }
 @PostMapping("/query") public ResponseEntity<?> query(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@RequestBody Query query){
  authorize(tenant,jwt);requireEnabled(tenant);
  if(query.tool()==null||!Set.of("search_students","get_student","get_student_attendance","get_student_fees").contains(query.tool())||query.arguments()==null||query.arguments().size()>6)throw new IllegalArgumentException("Invalid record tool");
  var data=mcp.call(tenant,jwt,query.tool(),query.arguments());authorize(tenant,jwt);return ok(data);
 }
 @PostMapping("/preview") public ResponseEntity<?> preview(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@RequestBody Change change){
  authorize(tenant,jwt);requireEnabled(tenant);
  if(!mcp.writesEnabled(tenant))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Record updates are disabled");
  if(change.studentId()==null)throw new IllegalArgumentException("Choose a student");String name=Rules.text(change.name(),150);
  var student=mcp.call(tenant,jwt,"get_student",Map.of("studentId",change.studentId().toString()));authorize(tenant,jwt);
  String previous=(String)student.get("name");if(previous==null||name.equals(previous))throw new IllegalArgumentException("Enter a different name");
  UUID id=UUID.randomUUID();Instant expires=clock.instant().plusSeconds(300);
  synchronized(pending){prune();if(pending.size()>=2048)throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Too many pending updates");pending.put(id,new Pending(tenant,jwt.getSubject(),change.studentId(),previous,name,expires));}
  return ok(Map.of("confirmationId",id,"studentId",change.studentId(),"admissionNo",student.get("admission_no"),"previousName",previous,"name",name,"expiresAt",expires.toString()));
 }
 @PostMapping("/confirm") public ResponseEntity<?> confirm(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@RequestBody Confirm confirmation){
  authorize(tenant,jwt);requireEnabled(tenant);
  if(!mcp.writesEnabled(tenant))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Record updates are disabled");
  Pending change;
  synchronized(pending){prune();change=pending.get(confirmation.confirmationId());
   if(change==null||!change.tenant().equals(tenant)||!change.subject().equals(jwt.getSubject()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Preview missing or expired. Prepare the update again.");
   // Consume once before external work. A lost response must never trigger an automatic retry.
   pending.remove(confirmation.confirmationId());
  }
  var result=mcp.call(tenant,jwt,"update_student_name",Map.of("studentId",change.student().toString(),"expectedName",change.previousName(),"name",change.name(),"confirm",true));
  authorize(tenant,jwt);return ok(result);
 }
 private void prune(){pending.entrySet().removeIf(e->!e.getValue().expires().isAfter(clock.instant()));}
}
