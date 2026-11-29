package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.domain.CompletionRules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

/** Tenant-scoped workflows. SQL is constant and all user values are bound. */
@RestController
@RequestMapping("/api/v1/t/{tenant}/extended")
public class CompletionController {
 private final JdbcTemplate db; private final TenantService scope;
 public CompletionController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static String s(Map<String,String>b,String k,int max){return Rules.text(b.get(k),max);}
 private static UUID id(Map<String,String>b,String k){return Rules.uuid(b.get(k));}
 private static int number(Map<String,String>b,String k){return Integer.parseInt(s(b,k,10));}
 private static long money(Map<String,String>b){return Rules.amount(Long.parseLong(s(b,"amount",15)));}
 private static ResponseStatusException conflict(String s){return new ResponseStatusException(HttpStatus.CONFLICT,s);}
 private static ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw missing();return rows.getFirst();}
 private Map<String,Object> done(UUID t,String a,String action,UUID key){scope.audit(t,a,action,key);return Map.of("id",key);}
 private boolean assigned(String actor,UUID clazz){return db.queryForObject("select count(*) from teacher_classes where subject=? and class_id=?",Long.class,actor,clazz)>0;}
 private boolean linked(String actor,UUID student){return db.queryForObject("select count(*) from student_access where subject=? and student_id=?",Long.class,actor,student)>0;}
 private void classAccess(String role,String actor,UUID clazz){if(!"ADMIN".equals(role)&&!("TEACHER".equals(role)&&assigned(actor,clazz)))throw TenantService.denied();}
 @GetMapping("/{resource}") public Object list(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String resource){String a=jwt.getSubject();return scope.inTenant(tenant,a,false,()->{
  String role=scope.role(tenant,a);
  if(resource.equals("homework-submissions")){
   String select="select h.id,h.homework_id,h.student_id,h.body,h.submitted_at,h.feedback,h.reviewed_at from homework_submissions h ";
   if("ADMIN".equals(role))return db.queryForList(select+"order by h.submitted_at desc,h.id limit 200");
   if("TEACHER".equals(role))return db.queryForList(select+"join homework w on w.tenant_id=h.tenant_id and w.id=h.homework_id join teacher_classes tc on tc.tenant_id=w.tenant_id and tc.class_id=w.class_id where tc.subject=? order by h.submitted_at desc,h.id limit 200",a);
   if(Set.of("STUDENT","PARENT").contains(role))return db.queryForList(select+"join student_access sa on sa.tenant_id=h.tenant_id and sa.student_id=h.student_id where sa.subject=? order by h.submitted_at desc,h.id limit 200",a);
   throw TenantService.denied();
  }
  if(resource.equals("period-attendance")){
   String select="select p.id,p.student_id,p.class_id,p.day,p.period,p.status from period_attendance p ";
   if("ADMIN".equals(role))return db.queryForList(select+"order by p.day desc,p.period,p.id limit 200");
   if("TEACHER".equals(role))return db.queryForList(select+"join teacher_classes tc on tc.tenant_id=p.tenant_id and tc.class_id=p.class_id where tc.subject=? order by p.day desc,p.period,p.id limit 200",a);
   if(Set.of("STUDENT","PARENT").contains(role))return db.queryForList(select+"join student_access sa on sa.tenant_id=p.tenant_id and sa.student_id=p.student_id where sa.subject=? order by p.day desc,p.period,p.id limit 200",a);
   throw TenantService.denied();
  }
  if(!"ADMIN".equals(role))throw TenantService.denied();
  return db.queryForList(switch(resource){
   case "school-branding" -> "select school_id,display_name,accent from school_branding order by display_name limit 200";
   case "academic-years" -> "select id,school_id,label,starts_on,ends_on,closed_at,closed_by from academic_years order by starts_on desc,id limit 200";
   case "offline-refunds" -> "select id,payment_id,reference,amount,reason,created_at from offline_refunds order by created_at desc,id limit 200";
   case "processing-records" -> "select id,student_id,notice_version,purpose,basis,evidence_reference,guardian_verified,created_at,withdrawn_at from processing_records order by created_at desc,id limit 200";
   case "student-transitions" -> "select id,student_id,old_class_id,new_class_id,effective_on,reason,created_at from student_transitions order by created_at desc,id limit 200";
   case "transport-stops" -> "select id,route_id,name,sequence_no from transport_stops order by route_id,sequence_no limit 200";
   default -> throw missing();
  });
 });}
 @PostMapping("/{resource}") public Object create(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String resource,@RequestBody Map<String,String>b){String a=jwt.getSubject();return scope.inTenant(tenant,a,false,()->{
  String role=scope.role(tenant,a);UUID key=UUID.randomUUID();
  switch(resource){
   case "homework-submissions" -> {
    if(!"STUDENT".equals(role))throw TenantService.denied();UUID student=id(b,"studentId"),hw=id(b,"homeworkId");
    if(!linked(a,student))throw TenantService.denied();
    var h=one("select class_id from homework where id=?",hw);var st=one("select class_id from students where id=? and active",student);
    if(!h.get("class_id").equals(st.get("class_id")))throw TenantService.denied();
    db.update("insert into homework_submissions(tenant_id,id,homework_id,student_id,body) values(?,?,?,?,?)",tenant,key,hw,student,s(b,"body",4000));
   }
   case "period-attendance" -> {
    if(!Set.of("ADMIN","TEACHER").contains(role))throw TenantService.denied();
    UUID student=id(b,"studentId");UUID clazz=(UUID)one("select class_id from students where id=? and active",student).get("class_id");classAccess(role,a,clazz);
    var day=Rules.date(b.get("day"));int period=CompletionRules.period(number(b,"period"));String status=Rules.attendance(b.get("status"));
    var old=db.queryForList("select id,status,class_id from period_attendance where student_id=? and day=? and period=?",student,day,period);
    if(!old.isEmpty()){var r=old.getFirst();if(status.equals(r.get("status"))&&clazz.equals(r.get("class_id")))return Map.of("id",r.get("id"),"replayed",true);throw conflict("Period attendance already recorded");}
    db.update("insert into period_attendance(tenant_id,id,student_id,class_id,day,period,status,actor) values(?,?,?,?,?,?,?,?)",tenant,key,student,clazz,day,period,status,a);
   }
   default -> {
    if(!"ADMIN".equals(role))throw TenantService.denied();
    switch(resource){
     case "school-branding" -> {key=id(b,"schoolId");db.update("insert into school_branding(tenant_id,school_id,display_name,accent) values(?,?,?,?) on conflict(tenant_id,school_id) do update set display_name=excluded.display_name,accent=excluded.accent",tenant,key,s(b,"displayName",150),CompletionRules.color(b.get("accent")));}
     case "academic-years" -> {UUID school=id(b,"schoolId");var start=Rules.date(b.get("startsOn"));var end=Rules.date(b.get("endsOn"));CompletionRules.dates(start,end);if(db.queryForObject("select count(*) from academic_years where school_id=? and starts_on<=? and ends_on>=?",Long.class,school,end,start)>0)throw conflict("Academic years overlap");db.update("insert into academic_years(tenant_id,id,school_id,label,starts_on,ends_on) values(?,?,?,?,?,?)",tenant,key,school,s(b,"label",30),start,end);}
     case "offline-refunds" -> {
      UUID payment=id(b,"paymentId");String ref=s(b,"reference",80);long amount=money(b);String reason=s(b,"reason",500);
      var existing=db.queryForList("select id,payment_id,amount from offline_refunds where reference=?",ref);
      if(!existing.isEmpty()){var r=existing.getFirst();if(CompletionRules.sameRefund(payment,r.get("payment_id"),amount,((Number)r.get("amount")).longValue()))return Map.of("id",r.get("id"),"replayed",true);throw conflict("Refund reference already used");}
      var p=one("select invoice_id,amount from payments where id=?",payment);UUID invoice=(UUID)p.get("invoice_id");var i=one("select paid from invoices where id=? for update",invoice);
      long already=db.queryForObject("select coalesce(sum(amount),0) from offline_refunds where payment_id=?",Long.class,payment);
      long next=CompletionRules.refund(((Number)p.get("amount")).longValue(),already,((Number)i.get("paid")).longValue(),amount);
      db.update("insert into offline_refunds(tenant_id,id,payment_id,reference,amount,reason,actor) values(?,?,?,?,?,?,?)",tenant,key,payment,ref,amount,reason,a);
      db.update("update invoices set paid=? where id=?",next,invoice);
     }
     case "processing-records" -> {
      String basis=CompletionRules.basis(b.get("basis"));String verified=s(b,"guardianVerified",5);if(!Set.of("true","false").contains(verified)||("CONSENT".equals(basis)&&!"true".equals(verified)))throw new IllegalArgumentException();
      db.update("insert into processing_records(tenant_id,id,student_id,notice_version,purpose,basis,evidence_reference,guardian_verified,actor) values(?,?,?,?,?,?,?,?,?)",tenant,key,id(b,"studentId"),s(b,"noticeVersion",40),s(b,"purpose",200),basis,s(b,"evidenceReference",200),Boolean.parseBoolean(verified),a);
     }
     case "student-transitions" -> {UUID student=id(b,"studentId"),next=id(b,"classId");var st=one("select school_id,class_id from students where id=? and active for update",student);UUID school=(UUID)st.get("school_id"),old=(UUID)st.get("class_id");if(old.equals(next))throw conflict("Student already assigned to this class");one("select id from classes where id=? and school_id=?",next,school);db.update("insert into student_transitions(tenant_id,id,school_id,student_id,old_class_id,new_class_id,effective_on,reason,actor) values(?,?,?,?,?,?,(now() at time zone 'Asia/Kolkata')::date,?,?)",tenant,key,school,student,old,next,s(b,"reason",500),a);db.update("update students set class_id=? where id=?",next,student);}
     case "transport-stops" -> {int seq=number(b,"sequenceNo");if(seq<1||seq>200)throw new IllegalArgumentException();db.update("insert into transport_stops(tenant_id,id,route_id,name,sequence_no) values(?,?,?,?,?)",tenant,key,id(b,"routeId"),s(b,"name",150),seq);}
     default -> throw missing();
    }
   }
  }
  return done(tenant,a,"EXT_"+resource.toUpperCase(Locale.ROOT),key);
 });}
 @PutMapping("/homework-submissions/{key}/feedback") public Object feedback(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID key,@RequestBody Map<String,String>b){String a=jwt.getSubject();return scope.inTenant(tenant,a,false,()->{
  String role=scope.role(tenant,a);if(!Set.of("ADMIN","TEACHER").contains(role))throw TenantService.denied();
  var row=one("select w.class_id from homework_submissions h join homework w on w.tenant_id=h.tenant_id and w.id=h.homework_id where h.id=?",key);classAccess(role,a,(UUID)row.get("class_id"));
  if(db.update("update homework_submissions set feedback=?,reviewed_at=now(),reviewed_by=? where id=? and reviewed_at is null",s(b,"feedback",4000),a,key)!=1)throw conflict("Feedback already recorded");db.update("insert into user_notifications(tenant_id,id,subject,kind) select sa.tenant_id,gen_random_uuid(),sa.subject,'HOMEWORK_FEEDBACK' from homework_submissions h join student_access sa on sa.tenant_id=h.tenant_id and sa.student_id=h.student_id join memberships m on m.tenant_id=sa.tenant_id and m.subject=sa.subject where h.id=? and m.active and m.role in ('PARENT','STUDENT')",key);return done(tenant,a,"HOMEWORK_FEEDBACK",key);
 });}
 @PutMapping("/processing-records/{key}/withdraw") public Object withdraw(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID key){String a=jwt.getSubject();return scope.inTenant(tenant,a,true,()->{
  if(db.update("update processing_records set withdrawn_at=now(),withdrawn_by=? where id=? and basis='CONSENT' and withdrawn_at is null",a,key)!=1)throw conflict("Consent record missing or already withdrawn");return done(tenant,a,"CONSENT_WITHDRAWAL_REVIEW_REQUIRED",key);
 });}
}
