package com.edusphere.school;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController
@RequestMapping("/api/v1/t/{tenant}/export")
public class ExportController {
 private final JdbcTemplate db;private final TenantService scope;
 private record Dataset(String table,String columns,String order,String filter,int tenantArgs){}
 private static final Map<String,Dataset> DATASETS=build();
 private static void add(Map<String,Dataset> out,Dataset d){out.put(d.table().replace('_','-'),d);}
 private static Map<String,Dataset> build(){
  var out=new LinkedHashMap<String,Dataset>();
  add(out,new Dataset("tenants","id,name,slug,status,student_limit","id","id=?",1));
  add(out,new Dataset("memberships","tenant_id,subject,role,active","subject","tenant_id=?",1));
  add(out,new Dataset("schools","tenant_id,id,name,code","id","tenant_id=?",1));
  add(out,new Dataset("classes","tenant_id,id,school_id,name,academic_year","id","tenant_id=?",1));
  add(out,new Dataset("students","tenant_id,id,school_id,class_id,admission_no,name,active","id","tenant_id=?",1));
  add(out,new Dataset("staff","tenant_id,id,school_id,name,employee_no","id","tenant_id=?",1));
  add(out,new Dataset("student_access","tenant_id,subject,student_id","subject,student_id","tenant_id=?",1));
  add(out,new Dataset("teacher_classes","tenant_id,subject,class_id","subject,class_id","tenant_id=?",1));
  add(out,new Dataset("attendance","tenant_id,student_id,day,status","student_id,day","tenant_id=?",1));
  add(out,new Dataset("invoices","tenant_id,id,student_id,reference,amount,paid,due_date","id","tenant_id=?",1));
  add(out,new Dataset("payments","tenant_id,id,invoice_id,reference,amount,created_at","id","tenant_id=?",1));
  add(out,new Dataset("exams","tenant_id,id,class_id,name,max_marks,published","id","tenant_id=?",1));
  add(out,new Dataset("marks","tenant_id,exam_id,student_id,earned","exam_id,student_id","tenant_id=?",1));
  add(out,new Dataset("homework","tenant_id,id,class_id,title,body,due_date","id","tenant_id=?",1));
  add(out,new Dataset("announcements","tenant_id,id,title,body,created_at","id","tenant_id=?",1));
  add(out,new Dataset("audit_events","tenant_id,id,actor,action,target_id,created_at","id","tenant_id=?",1));
  add(out,new Dataset("branches","tenant_id,id,school_id,name,code","id","tenant_id=?",1));
  add(out,new Dataset("subjects","tenant_id,id,school_id,name,code","id","tenant_id=?",1));
  add(out,new Dataset("timetable_entries","tenant_id,id,school_id,class_id,subject_id,teacher_subject,weekday,starts_at,ends_at","id","tenant_id=?",1));
  add(out,new Dataset("library_copies","tenant_id,id,school_id,title,accession_no","id","tenant_id=?",1));
  add(out,new Dataset("library_loans","tenant_id,id,school_id,copy_id,student_id,issued_on,due_on,returned_on","id","tenant_id=?",1));
  add(out,new Dataset("inventory_items","tenant_id,id,school_id,name,sku,quantity","id","tenant_id=?",1));
  add(out,new Dataset("inventory_movements","tenant_id,id,item_id,delta,reason,created_at","id","tenant_id=?",1));
  add(out,new Dataset("fee_structures","tenant_id,id,class_id,name,amount","id","tenant_id=?",1));
  add(out,new Dataset("privacy_requests","tenant_id,id,subject,kind,details,status,created_at","id","tenant_id=?",1));
  add(out,new Dataset("transport_routes","tenant_id,id,school_id,name,route_code","id","tenant_id=?",1));
  add(out,new Dataset("transport_vehicles","tenant_id,id,school_id,route_id,registration,capacity","id","tenant_id=?",1));
  add(out,new Dataset("transport_allocations","tenant_id,id,school_id,vehicle_id,student_id,started_on,ended_on","id","tenant_id=?",1));
  add(out,new Dataset("hostel_rooms","tenant_id,id,school_id,building,room_no,capacity","id","tenant_id=?",1));
  add(out,new Dataset("hostel_allocations","tenant_id,id,school_id,room_id,student_id,started_on,ended_on","id","tenant_id=?",1));
  add(out,new Dataset("payroll_records","tenant_id,id,staff_id,period_start,gross_minor,deductions_minor,net_minor,status,payment_reference","id","tenant_id=?",1));
  add(out,new Dataset("attendance_corrections","tenant_id,id,student_id,day,old_status,new_status,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("school_branding","tenant_id,school_id,display_name,accent,motto,initials,default_theme,density","school_id","tenant_id=?",1));
  add(out,new Dataset("academic_years","tenant_id,id,school_id,label,starts_on,ends_on,closed_at,closed_by","id","tenant_id=?",1));
  add(out,new Dataset("period_attendance","tenant_id,id,student_id,class_id,day,period,status,actor","id","tenant_id=?",1));
  add(out,new Dataset("homework_submissions","tenant_id,id,homework_id,student_id,body,submitted_at,feedback,reviewed_at,reviewed_by","id","tenant_id=?",1));
  add(out,new Dataset("offline_refunds","tenant_id,id,payment_id,reference,amount,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("processing_records","tenant_id,id,student_id,notice_version,purpose,basis,evidence_reference,guardian_verified,actor,created_at,withdrawn_at,withdrawn_by","id","tenant_id=?",1));
  add(out,new Dataset("transport_stops","tenant_id,id,route_id,name,sequence_no","id","tenant_id=?",1));
  add(out,new Dataset("import_batches","tenant_id,id,reference,digest,kind,row_count,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("subscription_plan_versions","id,code,version,name,monthly_minor,student_limit,created_at","id","id in (select plan_id from tenant_plan_assignments where tenant_id=? union select plan_id from subscription_receipts where tenant_id=? union select plan_id from subscription_periods where tenant_id=? union select plan_id from hosted_checkouts where tenant_id=? and plan_id is not null)",4));
  add(out,new Dataset("tenant_plan_assignments","tenant_id,id,plan_id,actor,reference,assigned_at","id","tenant_id=?",1));
  add(out,new Dataset("user_notifications","tenant_id,id,subject,kind,created_at,read_at","id","tenant_id=?",1));
  add(out,new Dataset("student_transitions","tenant_id,id,school_id,student_id,old_class_id,new_class_id,effective_on,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("support_grants","tenant_id,id,operator_subject,reason,requested_at,approved_by,expires_at,revoked_at","id","tenant_id=?",1));
  add(out,new Dataset("closure_requests","tenant_id,id,reason,requested_by,requested_at,approved_by,approved_at","id","tenant_id=?",1));
  add(out,new Dataset("student_documents","tenant_id,id,student_id,filename,digest,uploaded_by,created_at,storage_mode","id","tenant_id=?",1));
  add(out,new Dataset("hosted_checkouts","tenant_id,id,kind,invoice_id,plan_id,amount,provider_link,provider_payment,status,actor,created_at,merchant_account_reference","id","tenant_id=?",1));
  add(out,new Dataset("subscription_receipts","tenant_id,id,checkout_id,plan_id,amount,paid_at","id","tenant_id=?",1));
  add(out,new Dataset("notification_preferences","tenant_id,subject,channel,enabled,updated_at","subject,channel","tenant_id=?",1));
  add(out,new Dataset("retention_holds","tenant_id,id,reason,created_by,created_at,released_by,release_reason,released_at","id","tenant_id=?",1));
  add(out,new Dataset("staff_leave","tenant_id,id,staff_id,starts_on,ends_on,kind,reason,status,created_by,created_at,decided_by,decision_reason,decided_at","id","tenant_id=?",1));
  add(out,new Dataset("library_reservations","tenant_id,id,school_id,copy_id,student_id,expires_on,state,created_by,created_at,changed_by,changed_at,change_reason","id","tenant_id=?",1));
  add(out,new Dataset("library_renewals","tenant_id,id,loan_id,old_due_on,new_due_on,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("admission_applications","tenant_id,id,school_id,reference,name,status,student_id,created_by,created_at,decided_by,decision_reason,decided_at","id","tenant_id=?",1));
  add(out,new Dataset("school_access_roles","tenant_id,id,name,permission,active,created_by,created_at","id","tenant_id=?",1));
  add(out,new Dataset("school_access_grants","tenant_id,id,role_id,school_id,subject,created_by,created_at,revoked_at,revoked_by","id","tenant_id=?",1));
  add(out,new Dataset("merchant_onboarding","tenant_id,id,provider,account_reference,evidence_reference,status,requested_by,requested_at,reviewed_by,review_reason,reviewed_at","id","tenant_id=?",1));
  add(out,new Dataset("subscription_periods","tenant_id,id,plan_id,starts_on,ends_on,grace_until,amount_minor,reference,receipt_id,allocated_by,allocated_at,created_by,created_at","id","tenant_id=?",1));
  add(out,new Dataset("identity_invitations","tenant_id,id,email,role,evidence_ref,state,requested_by,requested_at,reviewed_by,reviewed_at,provider_subject,reconciliation_reference","id","tenant_id=?",1));
  add(out,new Dataset("notification_deliveries","tenant_id,id,notification_id,subject,channel,state,attempts,next_attempt,claimed_at,finished_at,provider_reference,created_at","id","tenant_id=?",1));
  add(out,new Dataset("driver_assignments","tenant_id,id,school_id,vehicle_id,staff_id,assigned_by,assigned_at,released_at,released_by,release_reason","id","tenant_id=?",1));
  add(out,new Dataset("transport_stop_assignments","tenant_id,id,allocation_id,pickup_stop_id,dropoff_stop_id,actor,updated_at","id","tenant_id=?",1));
  add(out,new Dataset("hostel_reservations","tenant_id,id,school_id,room_id,student_id,starts_on,ends_on,state,actor,created_at,changed_at,changed_by,change_reason","id","tenant_id=?",1));
  add(out,new Dataset("library_fines","tenant_id,id,loan_id,overdue_days,daily_minor,amount_minor,status,reason,actor,created_at,resolution_reference,resolved_by,resolved_at","id","tenant_id=?",1));
  add(out,new Dataset("suppliers","tenant_id,id,school_id,name,code,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("purchase_orders","tenant_id,id,school_id,supplier_id,item_id,reference,quantity,unit_minor,total_minor,status,actor,created_at,changed_by,changed_at,change_reason,movement_id","id","tenant_id=?",1));
  add(out,new Dataset("grading_schemes","tenant_id,id,school_id,code,version,bands,created_by,created_at","id","tenant_id=?",1));
  add(out,new Dataset("exam_grade_assignments","tenant_id,id,exam_id,scheme_id,created_by,created_at","id","tenant_id=?",1));
  add(out,new Dataset("hostel_fee_charges","tenant_id,id,allocation_id,student_id,invoice_id,period_start,reason,created_by,created_at","id","tenant_id=?",1));
  add(out,new Dataset("class_branch_assignments","tenant_id,id,school_id,class_id,branch_id,actor,updated_at","id","tenant_id=?",1));
  add(out,new Dataset("staff_branch_assignments","tenant_id,id,school_id,staff_id,branch_id,actor,updated_at","id","tenant_id=?",1));
  add(out,new Dataset("branch_access_grants","tenant_id,id,role_id,school_id,branch_id,subject,created_by,created_at,revoked_at,revoked_by","id","tenant_id=?",1));
  add(out,new Dataset("erasure_cases","tenant_id,id,privacy_request_id,outcome,evidence_reference,reason,requested_by,requested_at,status,reviewed_by,review_reason,reviewed_at,completion_reference,completed_by,completed_at","id","tenant_id=?",1));
  add(out,new Dataset("provider_refund_requests","tenant_id,id,payment_id,provider_refund_id,amount,reason,evidence_reference,requested_by,requested_at,status,reviewed_by,review_reason,reviewed_at,ledger_refund_id,posted_by,posted_at","id","tenant_id=?",1));
  add(out,new Dataset("school_calendar_events","tenant_id,id,school_id,title,kind,starts_on,ends_on,details,created_by,created_at,cancelled_at,cancelled_by","id","tenant_id=?",1));
  add(out,new Dataset("student_leave_requests","tenant_id,id,student_id,starts_on,ends_on,reason,requested_by,requested_at,status,decided_by,decided_at,decision_reason","id","tenant_id=?",1));
  add(out,new Dataset("parent_meeting_slots","tenant_id,id,class_id,teacher_subject,starts_at,ends_at,location,created_at,cancelled_at,cancelled_by","id","tenant_id=?",1));
  add(out,new Dataset("parent_meeting_bookings","tenant_id,id,slot_id,student_id,booked_by,booked_at,cancelled_at,cancelled_by","id","tenant_id=?",1));
  add(out,new Dataset("fee_billing_runs","tenant_id,id,fee_structure_id,class_id,period_start,due_date,amount_minor,roster_digest,student_count,created_by,created_at","id","tenant_id=?",1));
  add(out,new Dataset("fee_billing_items","tenant_id,id,run_id,student_id,invoice_id","id","tenant_id=?",1));
  add(out,new Dataset("front_office_visits","tenant_id,id,school_id,visitor_name,purpose,host_name,checked_in_at,checked_in_by,checked_out_at,checked_out_by","id","tenant_id=?",1));
  add(out,new Dataset("admission_inquiries","tenant_id,id,school_id,applicant_name,contact,requested_grade,status,application_id,created_at,created_by,updated_at","id","tenant_id=?",1));
  add(out,new Dataset("inquiry_followups","tenant_id,id,inquiry_id,note,actor,created_at,next_contact_on","id","tenant_id=?",1));
  add(out,new Dataset("ai_usage","tenant_id,id,created_at,provider,state,input_tokens,output_tokens,estimated_usd","id","tenant_id=?",1));
  add(out,new Dataset("promotion_runs","tenant_id,id,school_id,source_class_id,target_class_id,roster_digest,student_count,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("student_document_reviews","tenant_id,id,document_id,decision,evidence_reference,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("student_credentials","tenant_id,id,student_id,school_id,kind,school_name,student_name,admission_no,class_name,academic_year,issued_on,expires_on,purpose,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("credential_revocations","tenant_id,credential_id,reason,actor,created_at","credential_id","tenant_id=?",1));
  add(out,new Dataset("question_versions","tenant_id,id,question_key,version,school_id,class_id,subject_id,kind,difficulty,topic,prompt,answer,marks,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("question_reviews","tenant_id,version_id,decision,reason,actor,created_at","version_id","tenant_id=?",1));
  add(out,new Dataset("ledger_accounts","tenant_id,id,school_id,code,name,kind,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("ledger_journals","tenant_id,id,school_id,posted_on,debit_account,credit_account,amount_minor,reference,memo,reversal_of,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("ledger_closures","tenant_id,id,school_id,closed_through,reason,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("question_papers","tenant_id,id,school_id,class_id,subject_id,title,duration_minutes,instructions,total_marks,actor,created_at","id","tenant_id=?",1));
  add(out,new Dataset("question_paper_items","tenant_id,id,paper_id,version_id,position","id","tenant_id=?",1));
  return Collections.unmodifiableMap(out);
 }
 public ExportController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static List<Object> args(Dataset d,UUID t){return new ArrayList<>(Collections.nCopies(d.tenantArgs(),t));}
 @GetMapping("/catalog") public ResponseEntity<?> catalog(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   var catalog=new ArrayList<Map<String,Object>>();
   DATASETS.forEach((key,d)->catalog.add(Map.of("resource",key,"columns",List.of(d.columns().split(",")))));
   scope.audit(tenant,j.getSubject(),"EXPORT_CATALOG_READ",tenant);
   return ResponseEntity.ok().header("Cache-Control","no-store").body(Map.of("tenant",tenant,"datasets",catalog,"scope","Tenant-scoped logical records; document bytes via authorized document downloads; payment URLs and object versions excluded. Not a point-in-time backup."));
  });
 }
 private static String encode(String value){return Base64.getUrlEncoder().withoutPadding().encodeToString(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));}
 private static String decode(String value){return new String(Base64.getUrlDecoder().decode(value),java.nio.charset.StandardCharsets.UTF_8);}
 private static String cursor(UUID tenant,String resource,Long through,Dataset d,Map<String,Object> row){
  var values=new ArrayList<String>();values.add(tenant.toString());values.add(resource);values.add(through==null?"":through.toString());
  for(String key:d.order().split(","))values.add(Objects.requireNonNull(row.get(key)).toString());
  return String.join(".",values.stream().map(ExportController::encode).toList());
 }
 private static Object typed(String resource,String column,String value){
  return switch(column){
   case "subject","channel" -> {if(value.length()>255||value.indexOf(0)>=0)throw new IllegalArgumentException("Invalid cursor");yield value;}
   case "day" -> java.time.LocalDate.parse(value);
   case "id" -> "audit-events".equals(resource)?Long.valueOf(value):UUID.fromString(value);
   default -> UUID.fromString(value);
  };
 }
 @GetMapping("/records/{resource}") public ResponseEntity<?> records(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable String resource,
  @RequestParam(defaultValue="100") int limit,@RequestParam(defaultValue="0") long offset,@RequestParam(required=false) Long through,@RequestParam(required=false) String after){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   Dataset d=DATASETS.get(resource);if(d==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown export resource");
   boolean audit="audit-events".equals(resource);
   if(limit<1||limit>1000||offset!=0||(through!=null&&(!audit||through<0))||(after!=null&&(after.isBlank()||after.length()>4096)))throw new IllegalArgumentException("Invalid export pagination");
   Long bound=through;
   if(audit){
    if(after!=null&&bound==null)throw new IllegalArgumentException("Audit continuation requires through");
    long latest=db.queryForObject("select coalesce(max(id),0) from audit_events where tenant_id=?",Long.class,tenant);
    if(bound==null)bound=latest;else if(bound>latest)throw new IllegalArgumentException("Invalid audit boundary");
   }
   var parameters=args(d,tenant);String filter=d.filter();String[] keys=d.order().split(",");
   if(audit){filter+=" and id<=?";parameters.add(bound);}
   if(after!=null){
    try{
     String[] parts=after.split("\\.",-1);
     if(parts.length!=keys.length+3||!tenant.toString().equals(decode(parts[0]))||!resource.equals(decode(parts[1]))||!Objects.toString(bound,"").equals(decode(parts[2])))throw new IllegalArgumentException("Cursor mismatch");
     for(int i=0;i<keys.length;i++)parameters.add(typed(resource,keys[i],decode(parts[i+3])));
    }catch(RuntimeException e){throw new IllegalArgumentException("Invalid export cursor");}
    filter+=" and ("+d.order()+") > ("+String.join(",",Collections.nCopies(keys.length,"?"))+")";
   }
   parameters.add(limit+1);
   var rows=db.queryForList("select "+d.columns()+" from "+d.table()+" where "+filter+" order by "+d.order()+" limit ?",parameters.toArray());
   boolean more=rows.size()>limit;var page=more?rows.subList(0,limit):rows;
   Map<String,Object> result=new LinkedHashMap<>();
   result.put("tenant",tenant);result.put("resource",resource);result.put("rows",page);result.put("nextCursor",more?cursor(tenant,resource,bound,d,page.getLast()):null);result.put("through",bound);
   scope.audit(tenant,j.getSubject(),"EXPORT_RECORDS_"+d.table().toUpperCase(Locale.ROOT),tenant);
   return ResponseEntity.ok().header("Cache-Control","no-store").body(result);
  });
 }
}
