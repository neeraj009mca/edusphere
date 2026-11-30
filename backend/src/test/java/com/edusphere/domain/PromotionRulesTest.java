package com.edusphere.domain;
import java.util.*;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class PromotionRulesTest {
 @Test void digestIsStableButBoundToTenantClassesAndRoster(){
  UUID t=UUID.randomUUID(),a=UUID.randomUUID(),b=UUID.randomUUID(),x=UUID.randomUUID(),y=UUID.randomUUID();
  String d=PromotionRules.digest(t,a,b,List.of(x,y));
  assertEquals(d,PromotionRules.digest(t,a,b,List.of(y,x)));
  assertNotEquals(d,PromotionRules.digest(UUID.randomUUID(),a,b,List.of(x,y)));
  assertNotEquals(d,PromotionRules.digest(t,b,a,List.of(x,y)));
  assertNotEquals(d,PromotionRules.digest(t,a,b,List.of(x)));
  assertThrows(IllegalArgumentException.class,()->PromotionRules.digest(t,a,b,List.of(x,x)));
  assertThrows(IllegalArgumentException.class,()->PromotionRules.digest(t,a,a,List.of(x)));
  assertThrows(IllegalArgumentException.class,()->PromotionRules.digest(t,a,b,List.of()));
 }
 @Test void targetYearMustBeLaterAndStarted(){
  LocalDate end=LocalDate.of(2026,3,31),start=end.plusDays(1);
  assertTrue(PromotionRules.laterYear(end,start,start));
  assertFalse(PromotionRules.laterYear(end,end,start));
  assertFalse(PromotionRules.laterYear(end,start,end));
 }
 @Test void humanReviewAllowsOnlyExplicitDecisions(){
  assertEquals("VERIFIED",PromotionRules.documentDecision("VERIFIED"));
  assertEquals("REJECTED",PromotionRules.documentDecision("REJECTED"));
  assertThrows(IllegalArgumentException.class,()->PromotionRules.documentDecision("PENDING"));
  assertThrows(IllegalArgumentException.class,()->PromotionRules.documentDecision(null));
 }
}
