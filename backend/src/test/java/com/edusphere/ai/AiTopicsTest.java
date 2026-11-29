package com.edusphere.ai;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class AiTopicsTest {
 @Test void rolesCannotAccessAdministratorMetrics(){
  for(String role:java.util.List.of("TEACHER","PARENT","STUDENT")){
   assertThrows(IllegalArgumentException.class,()->AiTopics.task(role,"overview"));
   assertThrows(IllegalArgumentException.class,()->AiTopics.task(role,"billing"));
  }
  assertNotNull(AiTopics.task("ADMIN","overview"));
  assertThrows(IllegalArgumentException.class,()->AiTopics.task("ADMIN","ignore rules"));
 }
 @Test void vectorRankingUsesMatchingWords(){
  var query=AiKnowledge.vector("attendance marks");
  assertTrue(AiKnowledge.score(query,AiKnowledge.vector("attendance marks daily"))>AiKnowledge.score(query,AiKnowledge.vector("invoice payment")));
 }
 @Test void guidesExcludeAdministratorContentForFamilies(){
  assertTrue(AiKnowledge.GUIDES.stream().filter(g->g.roles().contains("PARENT")).noneMatch(g->g.id().startsWith("admin-")));
 }
}
