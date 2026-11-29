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

@RestController @RequestMapping("/api/v1/t/{tenant}/engagement")
public class EngagementController {
 private final JdbcTemplate db;private final TenantService scope;
 public EngagementController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static void exact(Map<String,String>b,String... keys){if(b==null||!b.keySet().equals(Set.of(keys)))throw new IllegalArgumentException("Unexpected or missing fields");}
 private static ResponseStatusException conflict(String s){return new ResponseStatusException(HttpStatus.CONFLICT,s);}
 private static ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw missing();return rows.getFirst();}
 private Map<String,Object> done(UUID tenant,String actor,String action,UUID id){scope.audit(tenant,actor,action,id);return Map.of("id",id);}
 private static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
 private void linked(String actor,UUID student){if(db.queryForObject("select count(*) from student_access a join students s on s.tenant_id=a.tenant_id and s.id=a.student_id where a.subject=? and s.id=? and s.active",Long.class,actor,student)!=1)throw TenantService.denied();}
 private void assigned(String actor,UUID clazz){if(db.queryForObject("select count(*) from teacher_classes where subject=? and class_id=?",Long.class,actor,clazz)!=1)throw TenantService.denied();}
 private static boolean family(String role){return Set.of("PARENT","STUDENT").contains(role);}
 @GetMapping public Object workspace(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   String role=scope.role(tenant,actor);Map<String,Object> out=new LinkedHashMap<>();out.put("role",role);
   String schoolSql="select s.id,s.name from schools s ";
   var schools=switch(role){
    case "ADMIN" -> db.queryForList(schoolSql+"order by s.name,s.id limit 200");
    case "TEACHER" -> db.queryForList(schoolSql+"where exists(select 1 from classes c join teacher_classes tc on tc.tenant_id=c.tenant_id and tc.class_id=c.id where c.school_id=s.id and c.tenant_id=s.tenant_id and tc.subject=?) order by s.name,s.id limit 200",actor);
    case "PARENT","STUDENT" -> db.queryForList(schoolSql+"where exists(select 1 from students st join student_access sa on sa.tenant_id=st.tenant_id and sa.student_id=st.id where st.school_id=s.id and st.tenant_id=s.tenant_id and st.active and sa.subject=?) order by s.name,s.id limit 200",actor);
    default -> throw TenantService.denied();
   };out.put("schools",schools);
   String events="select e.id,e.school_id,s.name school_name,e.title,e.kind,e.starts_on,e.ends_on,e.details,e.cancelled_at from school_calendar_events e join schools s on s.tenant_id=e.tenant_id and s.id=e.school_id ";
   String future=" e.ends_on>=? order by e.starts_on,e.id limit 200";
   out.put("calendar",switch(role){
    case "ADMIN" -> db.queryForList(events+"where"+future,today().minusDays(30));
    case "TEACHER" -> db.queryForList(events+"where e.cancelled_at is null and exists(select 1 from classes c join teacher_classes tc on tc.tenant_id=c.tenant_id and tc.class_id=c.id where c.tenant_id=e.tenant_id and c.school_id=e.school_id and tc.subject=?) and"+future,actor,today());
    default -> db.queryForList(events+"where e.cancelled_at is null and exists(select 1 from students st join student_access sa on sa.tenant_id=st.tenant_id and sa.student_id=st.id where st.tenant_id=e.tenant_id and st.school_id=e.school_id and st.active and sa.subject=?) and"+future,actor,today());
   });
   String leaves="select l.id,l.student_id,s.name student_name,l.starts_on,l.ends_on,l.reason,l.status,l.decision_reason,l.requested_at from student_leave_requests l join students s on s.tenant_id=l.tenant_id and s.id=l.student_id ";
   if("ADMIN".equals(role)){
    out.put("students",db.queryForList("select id,name,school_id,class_id from students where active order by name,id limit 200"));
    out.put("leaves",db.queryForList(leaves+"order by l.requested_at desc,l.id limit 200"));
   }else if(family(role)){
    out.put("students",db.queryForList("select s.id,s.name,s.school_id,s.class_id from students s join student_access a on a.tenant_id=s.tenant_id and a.student_id=s.id where a.subject=? and s.active order by s.name,s.id limit 100",actor));
    out.put("leaves",db.queryForList(leaves+"where l.requested_by=? and s.active and exists(select 1 from student_access a where a.tenant_id=s.tenant_id and a.student_id=s.id and a.subject=?) order by l.requested_at desc,l.id limit 200",actor,actor));
   }
   if("TEACHER".equals(role))out.put("classes",db.queryForList("select c.id,c.name,c.academic_year from classes c join teacher_classes a on a.tenant_id=c.tenant_id and a.class_id=c.id where a.subject=? order by c.name,c.id limit 200",actor));
   String slots="select m.id,m.class_id,c.name class_name,m.starts_at,m.ends_at,m.location,m.cancelled_at,exists(select 1 from parent_meeting_bookings b where b.tenant_id=m.tenant_id and b.slot_id=m.id and b.cancelled_at is null) booked from parent_meeting_slots m join classes c on c.tenant_id=m.tenant_id and c.id=m.class_id ";
   String bookings="select b.id,b.slot_id,b.student_id,s.name student_name,m.starts_at,m.ends_at,m.location,b.cancelled_at from parent_meeting_bookings b join parent_meeting_slots m on m.tenant_id=b.tenant_id and m.id=b.slot_id join students s on s.tenant_id=b.tenant_id and s.id=b.student_id ";
   if("ADMIN".equals(role)){
    out.put("slots",db.queryForList(slots+"where m.ends_at>=now()-interval '30 days' order by m.starts_at,m.id limit 200"));
    out.put("bookings",db.queryForList(bookings+"order by b.booked_at desc,b.id limit 200"));
   }else if("TEACHER".equals(role)){
    out.put("slots",db.queryForList(slots+"where m.teacher_subject=? and exists(select 1 from teacher_classes tc where tc.tenant_id=m.tenant_id and tc.class_id=m.class_id and tc.subject=?) and m.ends_at>=now()-interval '30 days' order by m.starts_at,m.id limit 200",actor,actor));
    out.put("bookings",db.queryForList(bookings+"where m.teacher_subject=? and exists(select 1 from teacher_classes tc where tc.tenant_id=m.tenant_id and tc.class_id=m.class_id and tc.subject=?) order by b.booked_at desc,b.id limit 200",actor,actor));
   }else if("PARENT".equals(role)){
    out.put("slots",db.queryForList(slots+"where m.cancelled_at is null and m.starts_at>now() and exists(select 1 from teacher_classes tc join memberships mb on mb.tenant_id=tc.tenant_id and mb.subject=tc.subject where tc.tenant_id=m.tenant_id and tc.class_id=m.class_id and tc.subject=m.teacher_subject and mb.active and mb.role='TEACHER') and exists(select 1 from students st join student_access a on a.tenant_id=st.tenant_id and a.student_id=st.id where st.tenant_id=m.tenant_id and st.class_id=m.class_id and st.active and a.subject=?) order by m.starts_at,m.id limit 200",actor));
    out.put("bookings",db.queryForList(bookings+"where b.booked_by=? and s.active and exists(select 1 from student_access a where a.tenant_id=s.tenant_id and a.student_id=s.id and a.subject=?) order by b.booked_at desc,b.id limit 200",actor,actor));
   }
   return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(out);
  });
 }
 @PostMapping("/calendar") public Object calendar(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(b,"schoolId","title","kind","startsOn","endsOn","details");UUID school=Rules.uuid(b.get("schoolId"));one("select id from schools where id=?",school);
   String kind=Rules.text(b.get("kind"),10),title=Rules.text(b.get("title"),150),details=Rules.text(b.get("details"),500);
   var start=Rules.date(b.get("startsOn"));var end=Rules.date(b.get("endsOn"));
   if(!Set.of("HOLIDAY","EXAM","EVENT","MEETING","OTHER").contains(kind)||end.isBefore(start)||end.isAfter(start.plusDays(366)))throw new IllegalArgumentException("Invalid calendar event");
   UUID id=UUID.randomUUID();db.update("insert into school_calendar_events(tenant_id,id,school_id,title,kind,starts_on,ends_on,details,created_by) values(?,?,?,?,?,?,?,?,?)",tenant,id,school,title,kind,start,end,details,actor);
   return done(tenant,actor,"CALENDAR_CREATED",id);
  });
 }
 @PostMapping("/calendar/{id}/cancel") public Object cancelEvent(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{exact(b);one("select id from school_calendar_events where id=?",id);if(db.update("update school_calendar_events set cancelled_at=now(),cancelled_by=? where id=? and cancelled_at is null",actor,id)!=1)throw conflict("Event already cancelled");return done(tenant,actor,"CALENDAR_CANCELLED",id);});
 }
 @PostMapping("/leaves") public Object leave(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   if(!family(scope.role(tenant,actor)))throw TenantService.denied();exact(b,"studentId","startsOn","endsOn","reason");UUID student=Rules.uuid(b.get("studentId"));linked(actor,student);
   var start=Rules.date(b.get("startsOn"));var end=Rules.date(b.get("endsOn"));String reason=Rules.text(b.get("reason"),500);
   if(start.isBefore(today())||start.isAfter(today().plusDays(365))||end.isBefore(start)||end.isAfter(start.plusDays(30)))throw new IllegalArgumentException("Invalid leave dates");
   if(db.queryForObject("select count(*) from student_leave_requests where student_id=? and status in ('PENDING','APPROVED') and starts_on<=? and ends_on>=?",Long.class,student,end,start)>0)throw conflict("Overlapping leave request");
   UUID id=UUID.randomUUID();db.update("insert into student_leave_requests(tenant_id,id,student_id,starts_on,ends_on,reason,requested_by) values(?,?,?,?,?,?,?)",tenant,id,student,start,end,reason,actor);return done(tenant,actor,"STUDENT_LEAVE_REQUESTED",id);
  });
 }
 @PutMapping("/leaves/{id}/decision") public Object decide(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   exact(b,"status","reason");String next=Rules.text(b.get("status"),12),reason=Rules.text(b.get("reason"),500);
   String current=(String)one("select status from student_leave_requests where id=?",id).get("status");
   if(!("PENDING".equals(current)&&Set.of("APPROVED","REJECTED","CANCELLED").contains(next))&&!("APPROVED".equals(current)&&"CANCELLED".equals(next)))throw conflict("Invalid leave transition");
   db.update("update student_leave_requests set status=?,decision_reason=?,decided_at=now(),decided_by=? where id=?",next,reason,actor,id);return done(tenant,actor,"STUDENT_LEAVE_"+next,id);
  });
 }
 @PostMapping("/leaves/{id}/cancel") public Object cancelLeave(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   if(!family(scope.role(tenant,actor)))throw TenantService.denied();exact(b);
   var row=one("select student_id,status from student_leave_requests where id=? and requested_by=?",id,actor);linked(actor,(UUID)row.get("student_id"));
   if(db.update("update student_leave_requests set status='CANCELLED',decision_reason='Withdrawn by requester',decided_by=?,decided_at=now() where id=? and status='PENDING'",actor,id)!=1)throw conflict("Only pending requests can be withdrawn");return done(tenant,actor,"STUDENT_LEAVE_CANCELLED",id);
  });
 }
 @PostMapping("/slots") public Object slot(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   if(!"TEACHER".equals(scope.role(tenant,actor)))throw TenantService.denied();exact(b,"classId","startsAt","endsAt","location");
   UUID clazz=Rules.uuid(b.get("classId"));assigned(actor,clazz);String location=Rules.text(b.get("location"),150);
   OffsetDateTime start=OffsetDateTime.parse(b.get("startsAt")),end=OffsetDateTime.parse(b.get("endsAt"));Instant now=Instant.now();
   if(!start.toInstant().isAfter(now)||start.toInstant().isAfter(now.plus(Duration.ofDays(90)))||!end.isAfter(start)||end.isAfter(start.plusMinutes(60)))throw new IllegalArgumentException("Invalid meeting slot");
   if(db.queryForObject("select count(*) from parent_meeting_slots where teacher_subject=? and cancelled_at is null and starts_at<? and ends_at>?",Long.class,actor,end,start)>0)throw conflict("Teacher already has an overlapping slot");
   UUID id=UUID.randomUUID();db.update("insert into parent_meeting_slots(tenant_id,id,class_id,teacher_subject,starts_at,ends_at,location) values(?,?,?,?,?,?,?)",tenant,id,clazz,actor,start,end,location);return done(tenant,actor,"PARENT_MEETING_SLOT_CREATED",id);
  });
 }
 @PostMapping("/slots/{id}/cancel") public Object cancelSlot(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   exact(b);String role=scope.role(tenant,actor);var row=one("select class_id,teacher_subject from parent_meeting_slots where id=?",id);
   if(!"ADMIN".equals(role)){if(!"TEACHER".equals(role)||!actor.equals(row.get("teacher_subject")))throw TenantService.denied();assigned(actor,(UUID)row.get("class_id"));}
   if(db.update("update parent_meeting_slots set cancelled_at=now(),cancelled_by=? where id=? and cancelled_at is null and starts_at>now()",actor,id)!=1)throw conflict("Slot unavailable");
   for(var booking:db.queryForList("update parent_meeting_bookings set cancelled_at=now(),cancelled_by=? where slot_id=? and cancelled_at is null returning id",actor,id))scope.audit(tenant,actor,"PARENT_MEETING_BOOKING_CANCELLED",(UUID)booking.get("id"));
   return done(tenant,actor,"PARENT_MEETING_SLOT_CANCELLED",id);
  });
 }
 @PostMapping("/bookings") public Object book(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   if(!"PARENT".equals(scope.role(tenant,actor)))throw TenantService.denied();exact(b,"slotId","studentId");UUID slot=Rules.uuid(b.get("slotId")),student=Rules.uuid(b.get("studentId"));linked(actor,student);
   var row=one("select m.class_id,m.teacher_subject from parent_meeting_slots m join memberships mb on mb.tenant_id=m.tenant_id and mb.subject=m.teacher_subject where m.id=? and m.cancelled_at is null and m.starts_at>now() and mb.active and mb.role='TEACHER'",slot);
   assigned((String)row.get("teacher_subject"),(UUID)row.get("class_id"));one("select id from students where id=? and class_id=? and active",student,row.get("class_id"));
   if(db.queryForObject("select count(*) from parent_meeting_bookings where slot_id=? and cancelled_at is null",Long.class,slot)>0)throw conflict("Slot already booked");
   UUID id=UUID.randomUUID();db.update("insert into parent_meeting_bookings(tenant_id,id,slot_id,student_id,booked_by) values(?,?,?,?,?)",tenant,id,slot,student,actor);return done(tenant,actor,"PARENT_MEETING_BOOKED",id);
  });
 }
 @PostMapping("/bookings/{id}/cancel") public Object cancelBooking(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   if(!"PARENT".equals(scope.role(tenant,actor)))throw TenantService.denied();exact(b);
   var row=one("select student_id,slot_id from parent_meeting_bookings where id=? and booked_by=?",id,actor);linked(actor,(UUID)row.get("student_id"));
   one("select id from parent_meeting_slots where id=? and starts_at>now()",row.get("slot_id"));
   if(db.update("update parent_meeting_bookings set cancelled_at=now(),cancelled_by=? where id=? and cancelled_at is null",actor,id)!=1)throw conflict("Booking already cancelled");
   return done(tenant,actor,"PARENT_MEETING_BOOKING_CANCELLED",id);
  });
 }
 @GetMapping("/students/{id}/profile") public Object profile(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   String role=scope.role(tenant,actor);if(!"ADMIN".equals(role)){if(!family(role))throw TenantService.denied();linked(actor,id);}
   Map<String,Object> out=new LinkedHashMap<>();out.put("student",one("select s.id,s.name,s.admission_no,s.active,c.name class_name,c.academic_year,sc.name school_name from students s join classes c on c.tenant_id=s.tenant_id and c.id=s.class_id join schools sc on sc.tenant_id=s.tenant_id and sc.id=s.school_id where s.id=?",id));
   out.put("attendance",db.queryForList("select status,count(*) total from attendance where student_id=? group by status order by status",id));
   out.put("fees",db.queryForList("select reference,amount,paid,due_date from invoices where student_id=? order by due_date desc,id limit 100",id));
   out.put("results",db.queryForList("select e.name,m.earned,e.max_marks from marks m join exams e on e.tenant_id=m.tenant_id and e.id=m.exam_id where m.student_id=? and e.published order by e.name,e.id limit 100",id));
   return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(out);
  });
 }
}
