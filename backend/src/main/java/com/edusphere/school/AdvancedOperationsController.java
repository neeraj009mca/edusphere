package com.edusphere.school;

import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController
@RequestMapping("/api/v1/t/{tenant}/advanced-operations")
public class AdvancedOperationsController {
 private final JdbcTemplate db;private final TenantService scope;
 public AdvancedOperationsController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static void exact(Map<String,String> body,String... fields){if(body==null||!body.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected fields");}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static UUID id(Map<String,String>b,String k){return Rules.uuid(b.get(k));}
 private static LocalDate date(Object value){return LocalDate.parse(value.toString());}
 private static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
 private static long number(Map<String,String>b,String key,long max){long value=Long.parseLong(Rules.text(b.get(key),15));if(value<1||value>max)throw new IllegalArgumentException("Invalid "+key);return value;}
 private Map<String,Object> done(UUID t,String actor,String event,UUID id){scope.audit(t,actor,event,id);return Map.of("id",id);}
 @GetMapping("/{resource}") public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable String resource,@RequestParam(defaultValue="100") int limit,@RequestParam(defaultValue="0") int offset){
  if(limit<1||limit>200||offset<0||offset>100000)throw new IllegalArgumentException("Invalid pagination");
  return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList(switch(resource){
   case "driver-assignments" -> "select id,school_id,vehicle_id,staff_id,assigned_by,assigned_at,released_at,released_by,release_reason from driver_assignments order by id limit ? offset ?";
   case "transport-stop-assignments" -> "select id,allocation_id,pickup_stop_id,dropoff_stop_id,actor,updated_at from transport_stop_assignments order by id limit ? offset ?";
   case "hostel-reservations" -> "select id,school_id,room_id,student_id,starts_on,ends_on,state,actor,created_at,changed_at,changed_by,change_reason from hostel_reservations order by id limit ? offset ?";
   case "hostel-fee-charges" -> "select h.id,h.allocation_id,h.student_id,h.invoice_id,h.period_start,h.reason,h.created_at,i.reference,i.amount,i.paid,i.due_date from hostel_fee_charges h join invoices i on i.tenant_id=h.tenant_id and i.id=h.invoice_id order by h.id limit ? offset ?";
   case "library-fines" -> "select id,loan_id,overdue_days,daily_minor,amount_minor,status,reason,actor,created_at,resolution_reference,resolved_by,resolved_at from library_fines order by id limit ? offset ?";
   case "suppliers" -> "select id,school_id,name,code,actor,created_at from suppliers order by id limit ? offset ?";
   case "purchase-orders" -> "select id,school_id,supplier_id,item_id,reference,quantity,unit_minor,total_minor,status,actor,created_at,changed_by,changed_at,change_reason,movement_id from purchase_orders order by id limit ? offset ?";
   default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");
  },limit,offset)));
 }
 @PostMapping("/driver-assignments") public Object driver(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"vehicleId","staffId");UUID v=id(b,"vehicleId"),staff=id(b,"staffId"),key=UUID.randomUUID();
   UUID school=(UUID)one("select school_id from transport_vehicles where id=?",v).get("school_id");one("select id from staff where id=? and school_id=?",staff,school);
   db.update("insert into driver_assignments(tenant_id,id,school_id,vehicle_id,staff_id,assigned_by) values(?,?,?,?,?,?)",tenant,key,school,v,staff,j.getSubject());
   return done(tenant,j.getSubject(),"DRIVER_ASSIGNED",key);
  });
 }
 @PostMapping("/driver-assignments/{id}/release") public Object releaseDriver(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"reason");one("select id from driver_assignments where id=?",id);
   if(db.update("update driver_assignments set released_at=now(),released_by=?,release_reason=? where id=? and released_at is null",j.getSubject(),Rules.text(b.get("reason"),500),id)!=1)throw conflict("Driver already released");
   return done(tenant,j.getSubject(),"DRIVER_RELEASED",id);
  });
 }
 @PutMapping("/transport-stop-assignments/{allocation}") public Object stops(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID allocation,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"pickupStopId","dropoffStopId");UUID pickup=id(b,"pickupStopId"),dropoff=id(b,"dropoffStopId");
   var row=one("select v.route_id,a.ended_on from transport_allocations a join transport_vehicles v on v.tenant_id=a.tenant_id and v.id=a.vehicle_id where a.id=?",allocation);
   if(row.get("ended_on")!=null)throw conflict("Allocation is closed");UUID route=(UUID)row.get("route_id");
   one("select id from transport_stops where id=? and route_id=?",pickup,route);one("select id from transport_stops where id=? and route_id=?",dropoff,route);
   UUID key=db.queryForObject("insert into transport_stop_assignments(tenant_id,id,allocation_id,pickup_stop_id,dropoff_stop_id,actor) values(?,?,?,?,?,?) on conflict(tenant_id,allocation_id) do update set pickup_stop_id=excluded.pickup_stop_id,dropoff_stop_id=excluded.dropoff_stop_id,actor=excluded.actor,updated_at=now() returning id",UUID.class,tenant,UUID.randomUUID(),allocation,pickup,dropoff,j.getSubject());
   return done(tenant,j.getSubject(),"TRANSPORT_STOPS_ASSIGNED",key);
  });
 }
 @PostMapping("/hostel-reservations") public Object reserve(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"roomId","studentId","startsOn","endsOn");UUID room=id(b,"roomId"),student=id(b,"studentId");
   LocalDate start=Rules.date(b.get("startsOn")),end=Rules.date(b.get("endsOn")),today=today();
   if(start.isBefore(today)||start.isAfter(today.plusDays(90))||end.isBefore(start)||end.isAfter(start.plusDays(90)))throw new IllegalArgumentException("Invalid reservation window");
   var target=one("select school_id,capacity from hostel_rooms where id=?",room);UUID school=(UUID)target.get("school_id");
   one("select id from students where id=? and school_id=? and active",student,school);
   for(var expired:db.queryForList("update hostel_reservations set state='EXPIRED',changed_at=now(),changed_by=?,change_reason='Reservation expired' where state='HELD' and ends_on<? returning id",j.getSubject(),today))scope.audit(tenant,j.getSubject(),"HOSTEL_RESERVATION_EXPIRED",(UUID)expired.get("id"));
   if(db.queryForObject("select count(*) from hostel_allocations where student_id=? and started_on<=? and (ended_on is null or ended_on>=?)",Long.class,student,end,start)>0)throw conflict("Student has overlapping allocation");
   // Conservative capacity: all holds in the requested window and overlapping allocations count.
   long used=db.queryForObject("select count(*) from hostel_allocations where room_id=? and started_on<=? and (ended_on is null or ended_on>=?)",Long.class,room,end,start);
   long held=db.queryForObject("select count(*) from hostel_reservations where room_id=? and state='HELD' and starts_on<=? and ends_on>=?",Long.class,room,end,start);
   if(used+held>=((Number)target.get("capacity")).longValue())throw conflict("Room unavailable for reservation");
   UUID key=UUID.randomUUID();db.update("insert into hostel_reservations(tenant_id,id,school_id,room_id,student_id,starts_on,ends_on,actor) values(?,?,?,?,?,?,?,?)",tenant,key,school,room,student,start,end,j.getSubject());return done(tenant,j.getSubject(),"HOSTEL_RESERVED",key);
  });
 }
 @PostMapping("/hostel-reservations/{id}/cancel") public Object cancelHostel(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"reason");one("select id from hostel_reservations where id=?",id);
   if(db.update("update hostel_reservations set state='CANCELLED',changed_at=now(),changed_by=?,change_reason=? where id=? and state='HELD' and ends_on>=?",j.getSubject(),Rules.text(b.get("reason"),500),id,today())!=1)throw conflict("Reservation unavailable");
   return done(tenant,j.getSubject(),"HOSTEL_RESERVATION_CANCELLED",id);
  });
 }
 @PostMapping("/hostel-fee-charges") public Object hostelFee(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"allocationId","periodStart","reference","amountMinor","dueDate","reason");UUID allocation=id(b,"allocationId");
   LocalDate period=Rules.date(b.get("periodStart")),due=Rules.date(b.get("dueDate"));if(period.getDayOfMonth()!=1||due.isBefore(period))throw new IllegalArgumentException("Invalid billing period or due date");
   long amount=Rules.amount(Long.parseLong(Rules.text(b.get("amountMinor"),15)));String reference=Rules.text(b.get("reference"),80),reason=Rules.text(b.get("reason"),500);
   var resident=one("select student_id,started_on,ended_on from hostel_allocations where id=?",allocation);UUID student=(UUID)resident.get("student_id");
   var prior=db.queryForList("select h.id,h.allocation_id,h.invoice_id,h.reason,i.reference,i.amount,i.due_date from hostel_fee_charges h join invoices i on i.tenant_id=h.tenant_id and i.id=h.invoice_id where h.student_id=? and h.period_start=?",student,period);
   if(!prior.isEmpty()){var p=prior.getFirst();if(allocation.equals(p.get("allocation_id"))&&reference.equals(p.get("reference"))&&amount==((Number)p.get("amount")).longValue()&&due.equals(date(p.get("due_date")))&&reason.equals(p.get("reason")))return Map.of("id",p.get("id"),"invoiceId",p.get("invoice_id"),"replayed",true);throw conflict("Hostel month already invoiced");}
   if(date(resident.get("started_on")).isAfter(period.plusMonths(1).minusDays(1))||resident.get("ended_on")!=null&&date(resident.get("ended_on")).isBefore(period))throw conflict("Allocation does not overlap billing month");
   UUID key=UUID.randomUUID(),invoice=UUID.randomUUID();db.update("insert into invoices(tenant_id,id,student_id,reference,amount,due_date) values(?,?,?,?,?,?)",tenant,invoice,student,reference,amount,due);
   db.update("insert into hostel_fee_charges(tenant_id,id,allocation_id,student_id,invoice_id,period_start,reason,created_by) values(?,?,?,?,?,?,?,?)",tenant,key,allocation,student,invoice,period,reason,j.getSubject());
   scope.audit(tenant,j.getSubject(),"HOSTEL_FEE_INVOICED",key);scope.audit(tenant,j.getSubject(),"INVOICES_CREATE",invoice);return Map.of("id",key,"invoiceId",invoice);
  });
 }
 @PostMapping("/library-fines") public Object fine(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"loanId","dailyMinor","reason");UUID loan=id(b,"loanId");var row=one("select due_on,returned_on from library_loans where id=?",loan);
   if(row.get("returned_on")==null)throw conflict("Return loan before assessing fine");
   long days=ChronoUnit.DAYS.between(date(row.get("due_on")),date(row.get("returned_on"))),rate=number(b,"dailyMinor",100000);
   if(days<1||days>3650)throw conflict("No supported overdue period");
   UUID key=UUID.randomUUID();db.update("insert into library_fines(tenant_id,id,loan_id,overdue_days,daily_minor,amount_minor,reason,actor) values(?,?,?,?,?,?,?,?)",tenant,key,loan,(int)days,rate,Math.multiplyExact(days,rate),Rules.text(b.get("reason"),500),j.getSubject());return done(tenant,j.getSubject(),"LIBRARY_FINE_ASSESSED",key);
  });
 }
 @PutMapping("/library-fines/{id}/resolution") public Object resolveFine(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"status","reference");String state=Rules.text(b.get("status"),10);if(!Set.of("PAID","WAIVED").contains(state))throw new IllegalArgumentException("Invalid fine resolution");
   one("select id from library_fines where id=?",id);
   if(db.update("update library_fines set status=?,resolution_reference=?,resolved_by=?,resolved_at=now() where id=? and status='ASSESSED'",state,Rules.text(b.get("reference"),100),j.getSubject(),id)!=1)throw conflict("Fine already resolved");
   return done(tenant,j.getSubject(),"LIBRARY_FINE_"+state,id);
  });
 }
 @PostMapping("/suppliers") public Object supplier(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"schoolId","name","code");UUID school=id(b,"schoolId"),key=UUID.randomUUID();one("select id from schools where id=?",school);
   db.update("insert into suppliers(tenant_id,id,school_id,name,code,actor) values(?,?,?,?,?,?)",tenant,key,school,Rules.text(b.get("name"),150),Rules.text(b.get("code"),60),j.getSubject());return done(tenant,j.getSubject(),"SUPPLIER_CREATED",key);
  });
 }
 @PostMapping("/purchase-orders") public Object purchase(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"supplierId","itemId","reference","quantity","unitMinor");UUID supplier=id(b,"supplierId"),item=id(b,"itemId"),key=UUID.randomUUID();
   UUID school=(UUID)one("select school_id from suppliers where id=?",supplier).get("school_id");one("select id from inventory_items where id=? and school_id=?",item,school);
   db.update("insert into purchase_orders(tenant_id,id,school_id,supplier_id,item_id,reference,quantity,unit_minor,actor) values(?,?,?,?,?,?,?,?,?)",tenant,key,school,supplier,item,Rules.text(b.get("reference"),80),(int)number(b,"quantity",100000),number(b,"unitMinor",1000000000),j.getSubject());return done(tenant,j.getSubject(),"PURCHASE_ORDER_CREATED",key);
  });
 }
 @PutMapping("/purchase-orders/{id}/decision") public Object purchaseDecision(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"status","reason");String next=Rules.text(b.get("status"),15),why=Rules.text(b.get("reason"),200);
   var row=one("select status,item_id,quantity from purchase_orders where id=?",id);String current=(String)row.get("status");
   if(!(current.equals("DRAFT")&&Set.of("APPROVED","CANCELLED").contains(next))&&!(current.equals("APPROVED")&&Set.of("RECEIVED","CANCELLED").contains(next)))throw conflict("Invalid purchase transition");
   UUID movement=null;
   if(next.equals("RECEIVED")){
    UUID item=(UUID)row.get("item_id");int quantity=((Number)row.get("quantity")).intValue();long existing=((Number)one("select quantity from inventory_items where id=? for update",item).get("quantity")).longValue();
    if(existing+quantity>Integer.MAX_VALUE)throw conflict("Inventory capacity exceeded");
    movement=UUID.randomUUID();
    db.update("update inventory_items set quantity=quantity+? where id=?",quantity,item);
    db.update("insert into inventory_movements(tenant_id,id,item_id,delta,reason) values(?,?,?,?,?)",tenant,movement,item,quantity,"Purchase receipt "+id);
    scope.audit(tenant,j.getSubject(),"PURCHASE_STOCK_RECEIVED",movement);
   }
   db.update("update purchase_orders set status=?,changed_by=?,changed_at=now(),change_reason=?,movement_id=? where id=?",next,j.getSubject(),why,movement,id);return done(tenant,j.getSubject(),"PURCHASE_ORDER_"+next,id);
  });
 }
}
