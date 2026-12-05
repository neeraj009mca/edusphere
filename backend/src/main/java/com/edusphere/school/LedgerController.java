package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Separate manual general-ledger foundation; does not post fees, initiate payments or modify invoices. */
@RestController @RequestMapping("/api/v1/t/{tenant}/accounting")
public class LedgerController {
 private final JdbcTemplate db;private final TenantService scope;
 public LedgerController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 private static ResponseStatusException conflict(String msg){return new ResponseStatusException(HttpStatus.CONFLICT,msg);}
 private Map<String,Object> one(String sql,Object...args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Accounting record unavailable");return rows.getFirst();}
 private static Map<String,Object> result(UUID id,boolean replay){return Map.of("id",id,"replayed",replay);}
 private void school(UUID tenant,UUID school){if(school==null)throw new IllegalArgumentException("School required");one("select id from schools where tenant_id=? and id=?",tenant,school);}
 private void open(UUID tenant,UUID school,LocalDate date){if(date.isAfter(today()))throw new IllegalArgumentException("Posting date cannot be in the future");if(db.queryForObject("select count(*) from ledger_closures where tenant_id=? and school_id=? and closed_through>=?",Long.class,tenant,school,date)>0)throw conflict("Accounting period is closed");}
 @GetMapping public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestParam(required=false) UUID schoolId,@RequestParam(required=false) String asOf,@RequestParam(defaultValue="0") int offset){
  if(offset<0||offset>100000)throw new IllegalArgumentException("Invalid offset");LocalDate date=asOf==null?today():Rules.date(asOf);if(date.isAfter(today()))throw new IllegalArgumentException("Future reporting date");
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   var schools=db.queryForList("select id,name from schools where tenant_id=? order by name,id limit 200",tenant);
   if(schoolId==null)return ok(Map.of("schools",schools,"accounts",List.of(),"journals",List.of(),"trialBalance",List.of(),"closures",List.of(),"hasMore",false));
   school(tenant,schoolId);
   var accounts=db.queryForList("select id,code,name,kind from ledger_accounts where tenant_id=? and school_id=? order by code,id limit 501",tenant,schoolId);
   var rows=db.queryForList("select j.id,j.posted_on,j.debit_account,j.credit_account,d.code debit_code,c.code credit_code,j.amount_minor,j.reference,j.memo,j.reversal_of,j.created_at,exists(select 1 from ledger_journals r where r.tenant_id=j.tenant_id and r.reversal_of=j.id) reversed from ledger_journals j join ledger_accounts d on d.tenant_id=j.tenant_id and d.id=j.debit_account join ledger_accounts c on c.tenant_id=j.tenant_id and c.id=j.credit_account where j.tenant_id=? and j.school_id=? and j.posted_on<=? order by j.posted_on desc,j.created_at desc,j.id limit 51 offset ?",tenant,schoolId,date,offset);
   var balance=db.queryForList("with legs as (select debit_account account_id,amount_minor::numeric debit,0::numeric credit from ledger_journals where tenant_id=? and school_id=? and posted_on<=? union all select credit_account,0::numeric,amount_minor::numeric from ledger_journals where tenant_id=? and school_id=? and posted_on<=?), totals as (select account_id,sum(debit) debit,sum(credit) credit from legs group by account_id) select a.id,a.code,a.name,a.kind,coalesce(t.debit,0)::text debit_minor,coalesce(t.credit,0)::text credit_minor,(coalesce(t.debit,0)-coalesce(t.credit,0))::text net_minor from ledger_accounts a left join totals t on t.account_id=a.id where a.tenant_id=? and a.school_id=? order by a.code,a.id",tenant,schoolId,date,tenant,schoolId,date,tenant,schoolId);
   var closures=db.queryForList("select id,closed_through,reason,created_at from ledger_closures where tenant_id=? and school_id=? order by closed_through desc limit 100",tenant,schoolId);
   return ok(Map.of("schools",schools,"accounts",accounts,"journals",rows.subList(0,Math.min(50,rows.size())),"trialBalance",balance,"closures",closures,"hasMore",rows.size()>50));
  });
 }
 public record Account(UUID requestId,UUID schoolId,String code,String name,String kind){}
 @PostMapping("/accounts") public ResponseEntity<?> account(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Account b){
  if(b.requestId()==null||!Set.of("ASSET","LIABILITY","EQUITY","INCOME","EXPENSE").contains(b.kind()==null?"":b.kind()))throw new IllegalArgumentException("Invalid account");
  String code=Rules.text(b.code(),30).toUpperCase(Locale.ROOT),name=Rules.text(b.name(),150),actor=j.getSubject();if(!code.matches("[A-Z0-9][A-Z0-9._-]{0,29}"))throw new IllegalArgumentException("Invalid account code");
  return scope.inTenant(tenant,actor,true,()->{
   school(tenant,b.schoolId());var old=db.queryForList("select school_id,code,name,kind,actor from ledger_accounts where tenant_id=? and id=?",tenant,b.requestId());
   if(!old.isEmpty()){var row=old.getFirst();if(!b.schoolId().equals(row.get("school_id"))||!code.equals(row.get("code"))||!name.equals(row.get("name"))||!b.kind().equals(row.get("kind"))||!actor.equals(row.get("actor")))throw conflict("Request ID already used");return ok(result(b.requestId(),true));}
   if(db.queryForObject("select count(*) from ledger_accounts where tenant_id=? and school_id=?",Long.class,tenant,b.schoolId())>=500)throw conflict("Account limit reached");
   if(db.queryForObject("select count(*) from ledger_accounts where tenant_id=? and school_id=? and code=?",Long.class,tenant,b.schoolId(),code)>0)throw conflict("Account code already exists");
   db.update("insert into ledger_accounts(tenant_id,id,school_id,code,name,kind,actor) values(?,?,?,?,?,?,?)",tenant,b.requestId(),b.schoolId(),code,name,b.kind(),actor);
   scope.audit(tenant,actor,"LEDGER_ACCOUNT_CREATED",b.requestId());return ok(result(b.requestId(),false));
  });
 }
 public record Journal(UUID requestId,UUID schoolId,String postedOn,UUID debitAccount,UUID creditAccount,long amountMinor,String reference,String memo,boolean confirmed){}
 private ResponseEntity<?> post(UUID tenant,String actor,UUID id,UUID school,LocalDate date,UUID debit,UUID credit,long amount,String ref,String memo,UUID reversal){
  if(id==null||debit==null||credit==null||debit.equals(credit))throw new IllegalArgumentException("Two distinct accounts required");Rules.amount(amount);
  var old=db.queryForList("select school_id,posted_on,debit_account,credit_account,amount_minor,reference,memo,reversal_of,actor from ledger_journals where tenant_id=? and id=?",tenant,id);
  if(!old.isEmpty()){var row=old.getFirst();if(!school.equals(row.get("school_id"))||!date.toString().equals(row.get("posted_on").toString())||!debit.equals(row.get("debit_account"))||!credit.equals(row.get("credit_account"))||amount!=((Number)row.get("amount_minor")).longValue()||!ref.equals(row.get("reference"))||!memo.equals(row.get("memo"))||!Objects.equals(reversal,row.get("reversal_of"))||!actor.equals(row.get("actor")))throw conflict("Request ID already used");return ok(result(id,true));}
  open(tenant,school,date);
  if(db.queryForObject("select count(*) from ledger_accounts where tenant_id=? and school_id=? and id in (?,?)",Long.class,tenant,school,debit,credit)!=2)throw conflict("Both accounts must belong to this school");
  if(db.queryForObject("select count(*) from ledger_journals where tenant_id=? and school_id=? and reference=?",Long.class,tenant,school,ref)>0)throw conflict("Reference already posted");
  if(reversal!=null&&db.queryForObject("select count(*) from ledger_journals where tenant_id=? and reversal_of=?",Long.class,tenant,reversal)>0)throw conflict("Journal already reversed");
  db.update("insert into ledger_journals(tenant_id,id,school_id,posted_on,debit_account,credit_account,amount_minor,reference,memo,reversal_of,actor) values(?,?,?,?,?,?,?,?,?,?,?)",tenant,id,school,date,debit,credit,amount,ref,memo,reversal,actor);
  scope.audit(tenant,actor,reversal==null?"LEDGER_JOURNAL_POSTED":"LEDGER_JOURNAL_REVERSED",id);return ok(result(id,false));
 }
 @PostMapping("/journals") public ResponseEntity<?> journal(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Journal b){
  if(!b.confirmed())throw new IllegalArgumentException("Confirm reviewed journal");
  LocalDate date=Rules.date(b.postedOn());String ref=Rules.text(b.reference(),80),memo=Rules.text(b.memo(),500),actor=j.getSubject();
  return scope.inTenant(tenant,actor,true,()->{school(tenant,b.schoolId());return post(tenant,actor,b.requestId(),b.schoolId(),date,b.debitAccount(),b.creditAccount(),b.amountMinor(),ref,memo,null);});
 }
 public record Reversal(UUID requestId,String postedOn,String reason,boolean confirmed){}
 @PostMapping("/journals/{id}/reverse") public ResponseEntity<?> reverse(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Reversal b){
  if(!b.confirmed())throw new IllegalArgumentException("Confirm reversal");LocalDate date=Rules.date(b.postedOn());String reason=Rules.text(b.reason(),500),actor=j.getSubject();
  return scope.inTenant(tenant,actor,true,()->{var row=one("select school_id,posted_on,debit_account,credit_account,amount_minor,reversal_of from ledger_journals where tenant_id=? and id=?",tenant,id);
   if(row.get("reversal_of")!=null)throw conflict("Cannot reverse a reversal; post an approved correction");
   if(date.isBefore(LocalDate.parse(row.get("posted_on").toString())))throw new IllegalArgumentException("Reversal precedes original");
   return post(tenant,actor,b.requestId(),(UUID)row.get("school_id"),date,(UUID)row.get("credit_account"),(UUID)row.get("debit_account"),((Number)row.get("amount_minor")).longValue(),"REV-"+id,reason,id);
  });
 }
 public record Close(UUID requestId,UUID schoolId,String through,String reason,boolean confirmed){}
 @PostMapping("/close") public ResponseEntity<?> close(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Close b){
  if(b.requestId()==null||!b.confirmed())throw new IllegalArgumentException("Confirm permanent period closure");LocalDate date=Rules.date(b.through());String reason=Rules.text(b.reason(),500),actor=j.getSubject();
  return scope.inTenant(tenant,actor,true,()->{
   school(tenant,b.schoolId());var old=db.queryForList("select school_id,closed_through,reason,actor from ledger_closures where tenant_id=? and id=?",tenant,b.requestId());
   if(!old.isEmpty()){var row=old.getFirst();if(!b.schoolId().equals(row.get("school_id"))||!date.toString().equals(row.get("closed_through").toString())||!reason.equals(row.get("reason"))||!actor.equals(row.get("actor")))throw conflict("Request ID already used");return ok(result(b.requestId(),true));}
   if(!date.isBefore(today()))throw new IllegalArgumentException("Only prior dates can be closed");
   open(tenant,b.schoolId(),date);
   db.update("insert into ledger_closures(tenant_id,id,school_id,closed_through,reason,actor) values(?,?,?,?,?,?)",tenant,b.requestId(),b.schoolId(),date,reason,actor);
   scope.audit(tenant,actor,"LEDGER_PERIOD_CLOSED",b.requestId());return ok(result(b.requestId(),false));
  });
 }
}
