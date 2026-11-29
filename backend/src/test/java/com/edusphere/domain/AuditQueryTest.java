package com.edusphere.domain;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class AuditQueryTest {
 private AuditQuery query(int limit,Long before,Long through){return new AuditQuery("","",null,null,null,limit,before,through);}
 @Test void validatesPagingAndBoundary(){
  for(int limit:new int[]{0,-1,101})assertThrows(IllegalArgumentException.class,()->query(limit,null,null));
  assertThrows(IllegalArgumentException.class,()->query(25,2L,null));
  assertThrows(IllegalArgumentException.class,()->query(25,3L,2L));
  assertThrows(IllegalArgumentException.class,()->query(25,0L,2L));
  assertThrows(IllegalArgumentException.class,()->query(25,null,-1L));
 }
 @Test void decimalCursorsPreserveBigintPrecision(){
  assertEquals(Long.MAX_VALUE,AuditQuery.cursor("9223372036854775807"));
  for(String value:new String[]{"-1","1.0","1e3","01","","9223372036854775808","1;drop table audit_events"})assertThrows(IllegalArgumentException.class,()->AuditQuery.cursor(value));
 }
 @Test void rejectsInvalidDateOrderAndOversizedFields(){
  assertThrows(IllegalArgumentException.class,()->new AuditQuery("","",null,LocalDate.of(2026,2,2),LocalDate.of(2026,2,1),25,null,null));
  assertThrows(IllegalArgumentException.class,()->new AuditQuery("x".repeat(256),"",null,null,null,25,null,null));
  assertThrows(IllegalArgumentException.class,()->new AuditQuery("","x".repeat(101),null,null,null,25,null,null));
 }
 @Test void parameterizesFiltersAndUsesInclusiveUtcDays(){
  UUID tenant=UUID.randomUUID(),target=UUID.randomUUID();String actor="actor' OR 1=1 --";LocalDate day=LocalDate.of(2026,11,29);
  var statement=new AuditQuery(actor," STUDENT_CREATED ",target,day,day,25,50L,100L).statement(tenant,100);
  assertFalse(statement.sql().contains(actor));assertTrue(statement.sql().contains("tenant_id=? and id<=? and id<?"));assertTrue(statement.sql().endsWith("order by id desc limit ?"));
  assertEquals(java.util.List.of(tenant,100L,50L,actor,"STUDENT_CREATED",target,day.atStartOfDay().atOffset(ZoneOffset.UTC),day.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC),26),statement.arguments());
 }
}
