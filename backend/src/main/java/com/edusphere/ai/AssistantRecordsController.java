package com.edusphere.ai;

import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Bounded admin reads for the internal MCP adapter; the normal tenant/RLS boundary applies. */
@RestController
@RequestMapping("/api/v1/t/{tenant}/assistant-records")
public class AssistantRecordsController {
 private final JdbcTemplate db;
 private final TenantService scope;
 public AssistantRecordsController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 @GetMapping("/capabilities") public ResponseEntity<?> capabilities(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->ok(Map.of("authorized",true)));
 }
 private Map<String,Object> student(UUID tenant,UUID student){
  var rows=db.queryForList("select id,school_id,class_id,admission_no,name,active from students where tenant_id=? and id=?",tenant,student);
  if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Student not found");
  return rows.getFirst();
 }
 @GetMapping("/students/{student}") public ResponseEntity<?> get(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID student){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->ok(student(tenant,student)));
 }
 private static void pagination(int limit,int offset){if(limit<1||limit>100||offset<0||offset>10000)throw new IllegalArgumentException("Invalid pagination");}
 private static Map<String,Object> page(List<Map<String,Object>> rows,int limit,int offset){
  var result=new LinkedHashMap<String,Object>();boolean more=rows.size()>limit;
  result.put("rows",more?rows.subList(0,limit):rows);result.put("nextOffset",more&&offset+limit<=10000?offset+limit:null);
  result.put("limit",limit);result.put("offset",offset);return result;
 }
 @GetMapping("/students/{student}/attendance") public ResponseEntity<?> attendance(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID student,
  @RequestParam String from,@RequestParam String to,@RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->{
   pagination(limit,offset);LocalDate start=Rules.date(from),end=Rules.date(to);
   if(start.isAfter(end)||ChronoUnit.DAYS.between(start,end)>366)throw new IllegalArgumentException("Invalid date range");
   student(tenant,student);
   return ok(page(db.queryForList("select student_id,day,status from attendance where tenant_id=? and student_id=? and day between ? and ? order by day desc limit ? offset ?",tenant,student,start,end,limit+1,offset),limit,offset));
  });
 }
 @GetMapping("/students/{student}/fees") public ResponseEntity<?> fees(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID student,
  @RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->{
   pagination(limit,offset);student(tenant,student);
   var result=page(db.queryForList("select id,student_id,reference,amount,paid,due_date from invoices where tenant_id=? and student_id=? order by due_date desc,id limit ? offset ?",tenant,student,limit+1,offset),limit,offset);
   var totals=db.queryForMap("select coalesce(sum(amount),0) amount,coalesce(sum(paid),0) paid,coalesce(sum(amount-paid),0) outstanding from invoices where tenant_id=? and student_id=?",tenant,student);
   result.put("currency","INR");result.put("totals",Map.of("amountMinor",totals.get("amount"),"paidMinor",totals.get("paid"),"outstandingMinor",totals.get("outstanding")));
   return ok(result);
  });
 }
}
