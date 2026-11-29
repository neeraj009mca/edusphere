package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController @RequestMapping("/api/v1/t/{tenant}/fee-billing")
public class FeeBillingController {
 private final JdbcTemplate db;private final TenantService scope;
 public FeeBillingController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private record Billing(UUID structure,LocalDate period,LocalDate due){}
 private record Preview(UUID clazz,long amount,List<Map<String,Object>> students,String digest){}
 private static ResponseStatusException conflict(String msg){return new ResponseStatusException(HttpStatus.CONFLICT,msg);}
 private static void exact(Map<String,String>b,String... keys){if(b==null||!b.keySet().equals(Set.of(keys)))throw new IllegalArgumentException("Unexpected or missing fields");}
 private Billing input(Map<String,String>b){
  UUID structure=Rules.uuid(b.get("feeStructureId"));LocalDate period=Rules.date(b.get("periodStart")),due=Rules.date(b.get("dueDate"));
  LocalDate month=LocalDate.now(ZoneId.of("Asia/Kolkata")).withDayOfMonth(1);
  if(period.getDayOfMonth()!=1||period.isBefore(month)||period.isAfter(month.plusMonths(12))||due.isBefore(period)||due.isAfter(period.plusMonths(2)))throw new IllegalArgumentException("Select current or future month and a due date within two months");
  return new Billing(structure,period,due);
 }
 private static String digest(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}}
 private Preview preview(Billing b){
  var structures=db.queryForList("select f.class_id,f.amount,c.school_id from fee_structures f join classes c on c.tenant_id=f.tenant_id and c.id=f.class_id where f.id=?",b.structure());
  if(structures.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Fee structure not found");
  var s=structures.getFirst();UUID clazz=(UUID)s.get("class_id");long amount=Rules.amount(((Number)s.get("amount")).longValue());
  var students=db.queryForList("select id,name,admission_no from students where class_id=? and school_id=? and active order by id limit 501",clazz,s.get("school_id"));
  if(students.isEmpty()||students.size()>500)throw conflict("Batch requires 1–500 active students");
  StringBuilder canonical=new StringBuilder().append(b.structure()).append('|').append(clazz).append('|').append(b.period()).append('|').append(b.due()).append('|').append(amount);
  for(var row:students)canonical.append('|').append(row.get("id"));
  return new Preview(clazz,amount,students,digest(canonical.toString()));
 }
 private List<Map<String,Object>> prior(Billing b){return db.queryForList("select id,roster_digest,due_date,student_count,amount_minor from fee_billing_runs where fee_structure_id=? and period_start=?",b.structure(),b.period());}
 private Map<String,Object> result(UUID id,int count,long amount,boolean replay){return Map.of("id",id,"studentCount",count,"amountMinor",amount,"totalMinor",Math.multiplyExact(amount,count),"replayed",replay);}
 @GetMapping public Object history(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(db.queryForList("select r.id,r.fee_structure_id,f.name fee_name,c.name class_name,r.period_start,r.due_date,r.amount_minor,r.student_count,r.created_at from fee_billing_runs r join fee_structures f on f.tenant_id=r.tenant_id and f.id=r.fee_structure_id join classes c on c.tenant_id=r.tenant_id and c.id=r.class_id order by r.created_at desc,r.id limit 200")));}
 @PostMapping("/preview") public Object preview(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){return scope.inTenant(tenant,j.getSubject(),true,()->{
  exact(b,"feeStructureId","periodStart","dueDate");var in=input(b);if(!prior(in).isEmpty())throw conflict("Billing already committed for this fee and month");
  var p=preview(in);return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(Map.of("digest",p.digest(),"amountMinor",p.amount(),"studentCount",p.students().size(),"totalMinor",Math.multiplyExact(p.amount(),p.students().size()),"students",p.students()));
 });}
 @PostMapping("/commit") public Object commit(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b,"feeStructureId","periodStart","dueDate","digest","confirmed");if(!"true".equals(b.get("confirmed")))throw new IllegalArgumentException("Confirm review and absence of duplicate manual charges");
  String expected=Rules.text(b.get("digest"),64);if(!expected.matches("[a-f0-9]{64}"))throw new IllegalArgumentException("Invalid preview digest");
  // Recognize exact retries even after month rollover, but never permit a new past-month charge.
  var lookup=new Billing(Rules.uuid(b.get("feeStructureId")),Rules.date(b.get("periodStart")),Rules.date(b.get("dueDate")));
  var existing=prior(lookup);if(!existing.isEmpty()){var old=existing.getFirst();if(!expected.equals(old.get("roster_digest"))||!lookup.due().equals(LocalDate.parse(old.get("due_date").toString())))throw conflict("Different billing already committed");return result((UUID)old.get("id"),((Number)old.get("student_count")).intValue(),((Number)old.get("amount_minor")).longValue(),true);}
  var in=input(b);var p=preview(in);if(!expected.equals(p.digest()))throw conflict("Fee or student roster changed; preview again");
  UUID id=UUID.randomUUID();db.update("insert into fee_billing_runs(tenant_id,id,fee_structure_id,class_id,period_start,due_date,amount_minor,roster_digest,student_count,created_by) values(?,?,?,?,?,?,?,?,?,?)",tenant,id,in.structure(),p.clazz(),in.period(),in.due(),p.amount(),p.digest(),p.students().size(),actor);
  for(var student:p.students()){
   UUID invoice=UUID.randomUUID();db.update("insert into invoices(tenant_id,id,student_id,reference,amount,due_date) values(?,?,?,?,?,?)",tenant,invoice,student.get("id"),"FEE-"+invoice,p.amount(),in.due());
   db.update("insert into fee_billing_items(tenant_id,id,run_id,student_id,invoice_id) values(?,?,?,?,?)",tenant,UUID.randomUUID(),id,student.get("id"),invoice);scope.audit(tenant,actor,"FEE_BATCH_INVOICE_CREATED",invoice);
  }
  scope.audit(tenant,actor,"FEE_BATCH_COMMITTED",id);return result(id,p.students().size(),p.amount(),false);
 });}
}
