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

@RestController
@RequestMapping("/api/v1/t/{tenant}")
public class LeaveLibraryController {
 private final JdbcTemplate db;
 private final TenantService scope;
 public LeaveLibraryController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static void exact(Map<String,String> body,String... fields){if(body==null||!body.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected or missing fields");}
 private Map<String,Object> done(UUID tenant,String actor,String action,UUID id){scope.audit(tenant,actor,action,id);return Map.of("id",id);}
 private static LocalDate date(Object v){return LocalDate.parse(v.toString());}
 @GetMapping("/staff-leave") public Object leaves(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,staff_id,starts_on,ends_on,kind,reason,status,created_by,created_at,decided_by,decision_reason,decided_at from staff_leave order by created_at desc,id limit 200")));
 }
 @PostMapping("/staff-leave") public Object leave(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"staffId","startsOn","endsOn","kind","reason");
   UUID staff=Rules.uuid(body.get("staffId"));var start=Rules.date(body.get("startsOn"));var end=Rules.date(body.get("endsOn"));
   String kind=Rules.text(body.get("kind"),20),why=Rules.text(body.get("reason"),500);
   if(end.isBefore(start)||end.isAfter(start.plusDays(365))||!Set.of("ANNUAL","SICK","UNPAID","OTHER").contains(kind))throw new IllegalArgumentException("Invalid leave");
   one("select id from staff where id=?",staff);
   if(db.queryForObject("select count(*) from staff_leave where staff_id=? and status in ('PENDING','APPROVED') and starts_on<=? and ends_on>=?",Long.class,staff,end,start)>0)throw conflict("Overlapping leave");
   UUID id=UUID.randomUUID();db.update("insert into staff_leave(tenant_id,id,staff_id,starts_on,ends_on,kind,reason,created_by) values(?,?,?,?,?,?,?,?)",tenant,id,staff,start,end,kind,why,actor);
   return done(tenant,actor,"STAFF_LEAVE_CREATED",id);
  });
 }
 @PutMapping("/staff-leave/{id}/decision") public Object decide(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"status","reason");String next=Rules.text(body.get("status"),20),why=Rules.text(body.get("reason"),500);
   String current=(String)one("select status from staff_leave where id=?",id).get("status");
   boolean valid=("PENDING".equals(current)&&Set.of("APPROVED","REJECTED","CANCELLED").contains(next))||("APPROVED".equals(current)&&"CANCELLED".equals(next));
   if(!valid)throw conflict("Invalid leave transition");
   db.update("update staff_leave set status=?,decided_by=?,decision_reason=?,decided_at=now() where id=?",next,actor,why,id);
   return done(tenant,actor,"STAFF_LEAVE_"+next,id);
  });
 }
 @GetMapping("/library-reservations") public Object reservations(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  return scope.inTenant(tenant,j.getSubject(),true,()->db.queryForList("select id,copy_id,student_id,expires_on,case when state='HELD' and expires_on<(now() at time zone 'Asia/Kolkata')::date then 'EXPIRED' else state end state,created_at,changed_at from library_reservations order by created_at desc,id limit 200"));
 }
 @PostMapping("/library-reservations") public Object reserve(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"copyId","studentId","expiresOn");
   UUID copy=Rules.uuid(body.get("copyId")),student=Rules.uuid(body.get("studentId"));LocalDate expiry=Rules.date(body.get("expiresOn")),today=LocalDate.now(ZoneId.of("Asia/Kolkata"));
   if(expiry.isBefore(today)||expiry.isAfter(today.plusDays(30)))throw new IllegalArgumentException("Reservation expiry must be within 30 days");
   UUID school=(UUID)one("select school_id from library_copies where id=?",copy).get("school_id");one("select id from students where id=? and school_id=? and active",student,school);
   if(db.queryForObject("select count(*) from library_loans where copy_id=? and student_id=? and returned_on is null",Long.class,copy,student)>0)throw conflict("Student already holds this copy");
   for(var row:db.queryForList("update library_reservations set state='EXPIRED',changed_by=?,changed_at=now(),change_reason='Expiry elapsed' where copy_id=? and state='HELD' and expires_on<? returning id",actor,copy,today))scope.audit(tenant,actor,"LIBRARY_RESERVATION_EXPIRED",(UUID)row.get("id"));
   UUID id=UUID.randomUUID();db.update("insert into library_reservations(tenant_id,id,school_id,copy_id,student_id,expires_on,created_by) values(?,?,?,?,?,?,?)",tenant,id,school,copy,student,expiry,actor);
   return done(tenant,actor,"LIBRARY_RESERVATION_CREATED",id);
  });
 }
 @PostMapping("/library-reservations/{id}/cancel") public Object cancel(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"reason");String why=Rules.text(body.get("reason"),500);
   one("select id from library_reservations where id=?",id);
   if(db.update("update library_reservations set state='CANCELLED',changed_by=?,changed_at=now(),change_reason=? where id=? and state='HELD' and expires_on>=(now() at time zone 'Asia/Kolkata')::date",actor,why,id)!=1)throw conflict("Reservation unavailable");
   return done(tenant,actor,"LIBRARY_RESERVATION_CANCELLED",id);
  });
 }
 @PostMapping("/library-loans/{id}/renew") public Object renew(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String> body){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(body,"dueOn","reason");LocalDate next=Rules.date(body.get("dueOn"));String why=Rules.text(body.get("reason"),500);
   var loan=one("select copy_id,student_id,due_on,returned_on from library_loans where id=?",id);
   if(loan.get("returned_on")!=null)throw conflict("Loan already returned");
   LocalDate old=date(loan.get("due_on"));if(!next.isAfter(old)||next.isAfter(old.plusDays(30)))throw new IllegalArgumentException("Invalid renewal date");
   if(db.queryForObject("select count(*) from library_reservations where copy_id=? and state='HELD' and expires_on>=(now() at time zone 'Asia/Kolkata')::date",Long.class,loan.get("copy_id"))>0)throw conflict("Copy has a pending reservation");
   db.update("update library_loans set due_on=? where id=?",next,id);
   UUID event=UUID.randomUUID();db.update("insert into library_renewals(tenant_id,id,loan_id,old_due_on,new_due_on,reason,actor) values(?,?,?,?,?,?,?)",tenant,event,id,old,next,why,actor);
   return done(tenant,actor,"LIBRARY_LOAN_RENEWED",event);
  });
 }
}
