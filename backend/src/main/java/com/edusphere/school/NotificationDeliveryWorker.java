package com.edusphere.school;

import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import software.amazon.awssdk.core.exception.SdkException;

@Service
public class NotificationDeliveryWorker {
 private final JdbcTemplate db;private final TransactionTemplate tx;private final TenantService scope;private final NotificationDeliveryProvider provider;
 private UUID cursor;
 public NotificationDeliveryWorker(JdbcTemplate db,TransactionTemplate tx,TenantService scope,NotificationDeliveryProvider provider){this.db=db;this.tx=tx;this.scope=scope;this.provider=provider;}
 @Scheduled(fixedDelayString="${edusphere.notification-poll-ms:30000}")
 public void poll(){
  if(!provider.enabled())return;
  var ids=cursor==null?db.queryForList("select id from tenants where status in ('ACTIVE','TRIAL') order by id limit 20",UUID.class):db.queryForList("select id from tenants where status in ('ACTIVE','TRIAL') and id>? order by id limit 20",UUID.class,cursor);
  for(UUID tenant:ids){cursor=tenant;UUID id=claim(tenant);if(id!=null)dispatch(tenant,id);}
  if(ids.size()<20)cursor=null;
 }
 private boolean context(UUID tenant){
  var rows=db.queryForList("select status from tenants where id=? for update",tenant);
  if(rows.isEmpty()||!Set.of("ACTIVE","TRIAL").contains(rows.getFirst().get("status")))return false;
  db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());return true;
 }
 private UUID claim(UUID tenant){return tx.execute(s->{
  if(!context(tenant))return null;
  // A crash after an external send cannot safely be retried. Retain for operator reconciliation.
  db.update("update notification_deliveries set state='REVIEW',finished_at=now() where state='SENDING' and claimed_at<now()-interval '10 minutes'");
  db.update("update notification_deliveries set state='CANCELLED',finished_at=now() where state in ('PENDING','RETRY') and created_at<now()-interval '7 days'");
  var rows=db.queryForList("select id from notification_deliveries where state in ('PENDING','RETRY') and next_attempt<=now() and attempts<3 order by next_attempt,id limit 1");
  if(rows.isEmpty())return null;UUID id=(UUID)rows.getFirst().get("id");
  if(db.update("update notification_deliveries set state='SENDING',attempts=attempts+1,claimed_at=now() where id=? and state in ('PENDING','RETRY')",id)!=1)return null;
  return id;
 });}
 private void dispatch(UUID tenant,UUID id){tx.executeWithoutResult(s->{
  if(!context(tenant))return;
  var rows=db.queryForList("select d.subject,d.channel,d.attempts,coalesce(p.enabled,false) enabled,coalesce(m.active,false) active from notification_deliveries d left join notification_preferences p on p.tenant_id=d.tenant_id and p.subject=d.subject and p.channel=d.channel left join memberships m on m.tenant_id=d.tenant_id and m.subject=d.subject where d.id=? and d.state='SENDING'",id);
  if(rows.isEmpty())return;var row=rows.getFirst();String channel=(String)row.get("channel");
  // Hold the same tenant lock as preference changes while dispatching. A completed opt-out precedes any subsequent send.
  if(!Boolean.TRUE.equals(row.get("enabled"))||!Boolean.TRUE.equals(row.get("active"))){finish(tenant,id,"CANCELLED",null);return;}
  if(!provider.supports(channel)){finish(tenant,id,"BLOCKED",null);return;}
  Optional<String> contact;
  try{contact=provider.verifiedContact((String)row.get("subject"),channel);}
  catch(SdkException e){
   int attempts=((Number)row.get("attempts")).intValue();
   if(attempts>=3){finish(tenant,id,"BLOCKED",null);return;}
   db.update("update notification_deliveries set state='RETRY',next_attempt=now()+(? * interval '1 minute') where id=?",attempts==1?2:10,id);
   return;
  }
  if(contact.isEmpty()){finish(tenant,id,"BLOCKED",null);return;}
  String reference;
  try{reference=provider.send(channel,contact.get());}
  catch(RuntimeException e){finish(tenant,id,"REVIEW",null);return;}
  finish(tenant,id,"SENT",reference);
 });}
 private void finish(UUID tenant,UUID id,String state,String reference){
  db.update("update notification_deliveries set state=?,provider_reference=?,finished_at=now() where id=? and state='SENDING'",state,reference,id);
  scope.audit(tenant,"system:notification-worker","DELIVERY_"+state,id);
 }
}
