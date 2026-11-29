package com.edusphere.school;

import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController
@RequestMapping("/api/v1/t/{tenant}/admissions")
public class AdmissionsController {
 private final JdbcTemplate db;
 private final TenantService scope;
 public AdmissionsController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static void exact(Map<String,String> body,String... fields){if(body==null||!body.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected or missing fields");}
 @GetMapping public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestParam(defaultValue="200") int limit,@RequestParam(defaultValue="0") int offset){
  if(limit<1||limit>200||offset<0||offset>100000)throw new IllegalArgumentException("Invalid pagination");
  return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,school_id,reference,name,status,student_id,created_at,decided_at,decided_by,decision_reason from admission_applications order by created_at desc,id limit ? offset ?",limit,offset)));
 }
 @PostMapping public Object create(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"schoolId","reference","name");UUID school=Rules.uuid(body.get("schoolId"));one("select id from schools where id=?",school);
   UUID id=UUID.randomUUID();db.update("insert into admission_applications(tenant_id,id,school_id,reference,name,created_by) values(?,?,?,?,?,?)",tenant,id,school,Rules.text(body.get("reference"),60),Rules.text(body.get("name"),150),actor);
   scope.audit(tenant,actor,"ADMISSION_APPLICATION_CREATED",id);return Map.of("id",id);
  });
 }
 @PostMapping("/{id}/accept") public Object accept(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"classId","admissionNo","reason");UUID clazz=Rules.uuid(body.get("classId"));String admissionNo=Rules.text(body.get("admissionNo"),40),why=Rules.text(body.get("reason"),500);
   var application=one("select school_id,name,status from admission_applications where id=?",id);
   if(!"PENDING".equals(application.get("status")))throw conflict("Application is no longer pending");
   UUID school=(UUID)application.get("school_id");
   one("select id from classes where id=? and school_id=?",clazz,school);
   if(db.queryForObject("select count(*) from classes c join academic_years y on y.tenant_id=c.tenant_id and y.school_id=c.school_id and y.label=c.academic_year where c.id=? and y.closed_at is not null",Long.class,clazz)>0)throw conflict("Academic year is closed");
   if(db.queryForObject("select count(*) from students where active",Long.class)>=db.queryForObject("select student_limit from tenants where id=?",Long.class,tenant))throw conflict("Student limit reached");
   UUID student=UUID.randomUUID();db.update("insert into students(tenant_id,id,school_id,class_id,admission_no,name) values(?,?,?,?,?,?)",tenant,student,school,clazz,admissionNo,application.get("name"));
   db.update("update admission_applications set status='ACCEPTED',student_id=?,decided_by=?,decision_reason=?,decided_at=now() where id=?",student,actor,why,id);
   scope.audit(tenant,actor,"ADMISSION_APPLICATION_ACCEPTED",id);scope.audit(tenant,actor,"STUDENT_ADMITTED",student);
   return Map.of("id",id,"studentId",student);
  });
 }
 @PutMapping("/{id}/decision") public Object decision(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"status","reason");String status=Rules.text(body.get("status"),20),why=Rules.text(body.get("reason"),500);
   if(!Set.of("REJECTED","WITHDRAWN").contains(status))throw new IllegalArgumentException("Invalid decision");
   var app=one("select status from admission_applications where id=?",id);
   if(!"PENDING".equals(app.get("status")))throw conflict("Application is no longer pending");
   db.update("update admission_applications set status=?,decided_by=?,decision_reason=?,decided_at=now() where id=?",status,actor,why,id);
   scope.audit(tenant,actor,"ADMISSION_APPLICATION_"+status,id);return Map.of("id",id);
  });
 }
}
