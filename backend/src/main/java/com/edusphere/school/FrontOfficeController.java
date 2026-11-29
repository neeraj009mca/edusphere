package com.edusphere.school;

import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController @RequestMapping("/api/v1/t/{tenant}/front-office")
public class FrontOfficeController {
 private final JdbcTemplate db;private final TenantService scope;
 public FrontOfficeController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static void exact(Map<String,String>b,String... keys){if(b==null||!b.keySet().equals(Set.of(keys)))throw new IllegalArgumentException("Unexpected or missing fields");}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static ResponseStatusException conflict(String s){return new ResponseStatusException(HttpStatus.CONFLICT,s);}
 private Map<String,Object> done(UUID tenant,String actor,String action,UUID id){scope.audit(tenant,actor,action,id);return Map.of("id",id);}
 @GetMapping public Object list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(Map.of(
  "schools",db.queryForList("select id,name from schools order by name,id limit 200"),
  "visits",db.queryForList("select v.id,s.name school_name,v.visitor_name,v.purpose,v.host_name,v.checked_in_at,v.checked_out_at from front_office_visits v join schools s on s.tenant_id=v.tenant_id and s.id=v.school_id order by (v.checked_out_at is null) desc,v.checked_in_at desc,v.id limit 200"),
  "inquiries",db.queryForList("select i.id,s.name school_name,i.applicant_name,i.contact,i.requested_grade,i.status,i.application_id,i.created_at,i.updated_at,(select f.next_contact_on from inquiry_followups f where f.tenant_id=i.tenant_id and f.inquiry_id=i.id order by f.created_at desc,f.id desc limit 1) next_contact_on from admission_inquiries i join schools s on s.tenant_id=i.tenant_id and s.id=i.school_id order by i.updated_at desc,i.id limit 200")
 )));}
 @PostMapping("/visits") public Object visit(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b,"schoolId","visitorName","purpose","hostName");UUID school=Rules.uuid(b.get("schoolId"));one("select id from schools where id=?",school);
  String name=Rules.text(b.get("visitorName"),150),purpose=Rules.text(b.get("purpose"),200),host=Rules.text(b.get("hostName"),150);
  UUID id=UUID.randomUUID();db.update("insert into front_office_visits(tenant_id,id,school_id,visitor_name,purpose,host_name,checked_in_by) values(?,?,?,?,?,?,?)",tenant,id,school,name,purpose,host,actor);return done(tenant,actor,"VISITOR_CHECKED_IN",id);
 });}
 @PostMapping("/visits/{id}/checkout") public Object checkout(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b);one("select id from front_office_visits where id=?",id);if(db.update("update front_office_visits set checked_out_at=now(),checked_out_by=? where id=? and checked_out_at is null",actor,id)!=1)throw conflict("Visitor already checked out");return done(tenant,actor,"VISITOR_CHECKED_OUT",id);
 });}
 @PostMapping("/inquiries") public Object inquiry(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b,"schoolId","applicantName","contact","requestedGrade");UUID school=Rules.uuid(b.get("schoolId"));one("select id from schools where id=?",school);
  String name=Rules.text(b.get("applicantName"),150),contact=Rules.text(b.get("contact"),150),grade=Rules.text(b.get("requestedGrade"),60);
  UUID id=UUID.randomUUID();db.update("insert into admission_inquiries(tenant_id,id,school_id,applicant_name,contact,requested_grade,created_by) values(?,?,?,?,?,?,?)",tenant,id,school,name,contact,grade,actor);return done(tenant,actor,"ADMISSION_INQUIRY_CREATED",id);
 });}
 @GetMapping("/inquiries/{id}/followups") public Object followups(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){return scope.inTenant(tenant,j.getSubject(),true,()->{
  one("select id from admission_inquiries where id=?",id);
  return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(db.queryForList("select id,note,next_contact_on,created_at from inquiry_followups where inquiry_id=? order by created_at desc,id desc limit 200",id));
 });}
 @PostMapping("/inquiries/{id}/followups") public Object followup(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b,"note","nextContactOn");String note=Rules.text(b.get("note"),500);LocalDate next=b.get("nextContactOn")==null||b.get("nextContactOn").isBlank()?null:Rules.date(b.get("nextContactOn"));LocalDate today=LocalDate.now(ZoneId.of("Asia/Kolkata"));
  if(next!=null&&(next.isBefore(today)||next.isAfter(today.plusDays(365))))throw new IllegalArgumentException("Invalid follow-up date");
  var row=one("select status from admission_inquiries where id=?",id);if(!Set.of("NEW","CONTACTED").contains(row.get("status")))throw conflict("Inquiry closed");
  UUID event=UUID.randomUUID();db.update("insert into inquiry_followups(tenant_id,id,inquiry_id,note,actor,next_contact_on) values(?,?,?,?,?,?)",tenant,event,id,note,actor,next);
  db.update("update admission_inquiries set status='CONTACTED',updated_at=now() where id=?",id);return done(tenant,actor,"ADMISSION_INQUIRY_FOLLOWUP",event);
 });}
 @PostMapping("/inquiries/{id}/close") public Object close(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b,"reason");String reason=Rules.text(b.get("reason"),500);one("select id from admission_inquiries where id=?",id);
  if(db.update("update admission_inquiries set status='CLOSED',updated_at=now() where id=? and status in ('NEW','CONTACTED')",id)!=1)throw conflict("Inquiry already closed");
  db.update("insert into inquiry_followups(tenant_id,id,inquiry_id,note,actor) values(?,?,?,?,?)",tenant,UUID.randomUUID(),id,reason,actor);return done(tenant,actor,"ADMISSION_INQUIRY_CLOSED",id);
 });}
 @PostMapping("/inquiries/{id}/convert") public Object convert(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
  exact(b,"reference");String reference=Rules.text(b.get("reference"),60);var row=one("select school_id,applicant_name,status,application_id from admission_inquiries where id=?",id);
  if("CONVERTED".equals(row.get("status"))){var prior=one("select reference from admission_applications where id=?",row.get("application_id"));if(!reference.equals(prior.get("reference")))throw conflict("Inquiry already converted with a different reference");return Map.of("id",row.get("application_id"),"replayed",true);}
  if(!Set.of("NEW","CONTACTED").contains(row.get("status")))throw conflict("Inquiry closed");
  UUID app=UUID.randomUUID();db.update("insert into admission_applications(tenant_id,id,school_id,reference,name,created_by) values(?,?,?,?,?,?)",tenant,app,row.get("school_id"),reference,row.get("applicant_name"),actor);
  db.update("update admission_inquiries set status='CONVERTED',application_id=?,updated_at=now() where id=?",app,id);scope.audit(tenant,actor,"ADMISSION_APPLICATION_CREATED",app);scope.audit(tenant,actor,"ADMISSION_INQUIRY_CONVERTED",id);return Map.of("id",app,"replayed",false);
 });}
}
