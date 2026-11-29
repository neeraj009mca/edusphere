package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.domain.OperationsRules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@RestController
@RequestMapping("/api/v1/t/{tenant}/operations")
public class OperationsController {
 private final JdbcTemplate db; private final TenantService scope;
 public OperationsController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static String s(Map<String,String>b,String k,int max){return Rules.text(b.get(k),max);}
 private static UUID id(Map<String,String>b,String k){return Rules.uuid(b.get(k));}
 private static long number(Map<String,String>b,String k){return Long.parseLong(s(b,k,15));}
 private static int capacity(Map<String,String>b){return OperationsRules.capacity(Integer.parseInt(s(b,"capacity",3)));}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private Map<String,Object> done(UUID tenant,String actor,String action,UUID id){scope.audit(tenant,actor,action,id);return Map.of("id",id);}
 @GetMapping("/{resource}") public Object list(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String resource){return scope.inTenant(tenant,jwt.getSubject(),true,()->db.queryForList(switch(resource){
  case "transport-routes" -> "select id,school_id,name,route_code from transport_routes order by name limit 200";
  case "transport-vehicles" -> "select id,school_id,route_id,registration,capacity from transport_vehicles order by registration limit 200";
  case "transport-allocations" -> "select id,student_id,vehicle_id,started_on,ended_on from transport_allocations order by started_on desc,id limit 200";
  case "hostel-rooms" -> "select id,school_id,building,room_no,capacity from hostel_rooms order by building,room_no limit 200";
  case "hostel-allocations" -> "select id,student_id,room_id,started_on,ended_on from hostel_allocations order by started_on desc,id limit 200";
  case "payroll-records" -> "select id,staff_id,period_start,gross_minor,deductions_minor,net_minor,status,payment_reference from payroll_records order by period_start desc,id limit 200";
  case "attendance-corrections" -> "select id,student_id,day,old_status,new_status,reason,created_at from attendance_corrections order by created_at desc,id limit 200";
  default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");
 }));}
 @PostMapping("/{resource}") public Object create(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String resource,@RequestBody Map<String,String>b){String actor=jwt.getSubject();return scope.inTenant(tenant,actor,true,()->{
  UUID key=UUID.randomUUID();
  switch(resource){
   case "transport-routes" -> db.update("insert into transport_routes(tenant_id,id,school_id,name,route_code) values(?,?,?,?,?)",tenant,key,id(b,"schoolId"),s(b,"name",150),s(b,"routeCode",40));
   case "transport-vehicles" -> db.update("insert into transport_vehicles(tenant_id,id,school_id,route_id,registration,capacity) values(?,?,?,?,?,?)",tenant,key,id(b,"schoolId"),id(b,"routeId"),s(b,"registration",40).toUpperCase(Locale.ROOT),capacity(b));
   case "hostel-rooms" -> db.update("insert into hostel_rooms(tenant_id,id,school_id,building,room_no,capacity) values(?,?,?,?,?,?)",tenant,key,id(b,"schoolId"),s(b,"building",100),s(b,"roomNo",40),capacity(b));
   case "transport-allocations","hostel-allocations" -> allocate(tenant,key,b,resource.equals("transport-allocations"),actor);
   case "payroll-records" -> {long gross=number(b,"grossMinor"),deductions=number(b,"deductionsMinor");OperationsRules.net(gross,deductions);db.update("insert into payroll_records(tenant_id,id,staff_id,period_start,gross_minor,deductions_minor) values(?,?,?,?,?,?)",tenant,key,id(b,"staffId"),OperationsRules.month(Rules.date(b.get("periodStart"))),gross,deductions);}
   case "attendance-corrections" -> {UUID student=id(b,"studentId");var day=Rules.date(b.get("day"));String next=Rules.attendance(b.get("status")),reason=s(b,"reason",500);String old=(String)one("select status from attendance where student_id=? and day=? for update",student,day).get("status");if(!OperationsRules.changedAttendance(old,next))throw conflict("No attendance change");db.update("update attendance set status=? where student_id=? and day=?",next,student,day);db.update("insert into attendance_corrections(tenant_id,id,student_id,day,old_status,new_status,reason,actor) values(?,?,?,?,?,?,?,?)",tenant,key,student,day,old,next,reason,actor);}
   default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");
  }return done(tenant,actor,resource.toUpperCase(Locale.ROOT)+"_CREATE",key);
 });}
 private void allocate(UUID tenant,UUID key,Map<String,String>b,boolean transport,String actor){UUID target=id(b,transport?"vehicleId":"roomId"),student=id(b,"studentId");var day=Rules.date(b.get("startedOn"));var row=one(transport?"select school_id,capacity from transport_vehicles where id=? for update":"select school_id,capacity from hostel_rooms where id=? for update",target);UUID school=(UUID)row.get("school_id");one("select id from students where id=? and school_id=? and active",student,school);long overlaps=db.queryForObject(transport?"select count(*) from transport_allocations where student_id=? and (ended_on is null or ended_on>=?)":"select count(*) from hostel_allocations where student_id=? and (ended_on is null or ended_on>=?)",Long.class,student,day);if(overlaps>0)throw conflict("Student already has an overlapping allocation");long used=db.queryForObject(transport?"select count(*) from transport_allocations where vehicle_id=? and ended_on is null":"select count(*) from hostel_allocations where room_id=? and ended_on is null",Long.class,target);UUID hold=null;
 if(!transport){
  var holds=db.queryForList("select id,room_id,starts_on,ends_on from hostel_reservations where student_id=? and state='HELD' and ends_on>=greatest(?,(now() at time zone 'Asia/Kolkata')::date)",student,day);
  if(!holds.isEmpty()){
   var h=holds.getFirst();if(!target.equals(h.get("room_id"))||day.isBefore(java.time.LocalDate.parse(h.get("starts_on").toString()))||day.isAfter(java.time.LocalDate.parse(h.get("ends_on").toString())))throw conflict("Student has an active reservation; use or cancel it first");
   hold=(UUID)h.get("id");
  }
  // Allocations are open-ended; conservatively preserve all future held slots.
  used+=db.queryForObject("select count(*) from hostel_reservations where room_id=? and state='HELD' and ends_on>=greatest(?,(now() at time zone 'Asia/Kolkata')::date) and student_id<>?",Long.class,target,day,student);
 }
 if(!OperationsRules.hasSpace(((Number)row.get("capacity")).intValue(),used))throw conflict("Capacity reached");db.update(transport?"insert into transport_allocations(tenant_id,id,school_id,vehicle_id,student_id,started_on) values(?,?,?,?,?,?)":"insert into hostel_allocations(tenant_id,id,school_id,room_id,student_id,started_on) values(?,?,?,?,?,?)",tenant,key,school,target,student,day);if(hold!=null){db.update("update hostel_reservations set state='FULFILLED',changed_at=now(),changed_by=?,change_reason='Allocation created' where id=?",actor,hold);scope.audit(tenant,actor,"HOSTEL_RESERVATION_FULFILLED",hold);}}
 @PutMapping("/{resource}/{key}/close") public Object close(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String resource,@PathVariable UUID key,@RequestBody Map<String,String>b){String actor=jwt.getSubject();return scope.inTenant(tenant,actor,true,()->{String sql=switch(resource){case "transport-allocations" -> "update transport_allocations set ended_on=? where id=? and ended_on is null and started_on<=?";case "hostel-allocations" -> "update hostel_allocations set ended_on=? where id=? and ended_on is null and started_on<=?";default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");};var day=Rules.date(b.get("endedOn"));if(db.update(sql,day,key,day)!=1)throw conflict("Allocation unavailable or invalid end date");return done(tenant,actor,resource.toUpperCase(Locale.ROOT)+"_CLOSE",key);});}
 @PutMapping("/payroll-records/{key}/status") public Object payroll(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID key,@RequestBody Map<String,String>b){String actor=jwt.getSubject();return scope.inTenant(tenant,actor,true,()->{String next=s(b,"status",10),old=(String)one("select status from payroll_records where id=? for update",key).get("status");if(!OperationsRules.payrollTransition(old,next))throw conflict("Invalid payroll transition");String reference="PAID".equals(next)?s(b,"paymentReference",80):null;db.update("update payroll_records set status=?,payment_reference=? where id=?",next,reference,key);return done(tenant,actor,"PAYROLL_"+next,key);});}
}
