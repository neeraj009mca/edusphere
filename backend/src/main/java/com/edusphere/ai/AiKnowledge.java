package com.edusphere.ai;

import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Reviewed workflow text only; no school-provided documents or personal data. */
@Component
public class AiKnowledge {
 record Guide(String id, Set<String> roles, String text) {}
 static final Set<String> ALL=Set.of("ADMIN","TEACHER","PARENT","STUDENT");
 static final List<Guide> GUIDES=List.of(
  new Guide("admin-overview",Set.of("ADMIN"),"Dashboard: enrollment counts active students. Attendance is today's recorded marks in IST, not all enrolled students. Fees are invoice balances in INR. A snapshot cannot establish trends."),
  new Guide("admin-billing",Set.of("ADMIN"),"Finance: use Monthly fee billing to preview a batch before generating invoices. Review Invoices and Payments to reconcile balances. Never infer that outstanding balances are overdue."),
  new Guide("admin-attendance",Set.of("ADMIN"),"Attendance: review daily marks and attendance corrections. Check missing marks before comparing attendance rates. Never infer reasons for absences."),
  new Guide("teacher-homework",Set.of("TEACHER"),"Homework: use the homework workspace to publish to assigned classes, and Homework submissions to review work and provide feedback. Do not publish personal information."),
  new Guide("teacher-attendance",Set.of("TEACHER"),"Attendance: record attendance for assigned classes using attendance or period attendance. Refer corrections outside your authority to the school administrator."),
  new Guide("family-homework",Set.of("PARENT","STUDENT"),"Portal: review assigned homework and submissions. Students can use Homework submit. Parents can review available submissions; contact the school for missing records."),
  new Guide("family-calendar",Set.of("PARENT","STUDENT"),"School calendar and family services: review events and available leave or meeting workflows. Contact the school for school-specific dates and policies."),
  new Guide("privacy",ALL,"Privacy requests: use the privacy request workspace to contact the school about access, corrections, erasure or grievances. Never share passwords, identity documents or student details with an AI assistant.")
 );
 private final JdbcTemplate db; private final boolean pgvector;
 public AiKnowledge(JdbcTemplate db,@Value("${edusphere.ai-pgvector:false}") boolean pgvector){this.db=db;this.pgvector=pgvector;}
 static float[] vector(String text){
  float[] v=new float[128];for(String word:text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))if(!word.isBlank())v[Math.floorMod(word.hashCode(),v.length)]++;
  return v;
 }
 static String literal(float[] v){var j=new StringJoiner(",","[","]");for(float n:v)j.add(Float.toString(n));return j.toString();}
 static double score(float[] a,float[] b){double dot=0,x=0,y=0;for(int i=0;i<a.length;i++){dot+=a[i]*b[i];x+=a[i]*a[i];y+=b[i]*b[i];}return x==0||y==0?0:dot/Math.sqrt(x*y);}
 List<Guide> retrieve(String role,String query){
  var allowed=GUIDES.stream().filter(g->g.roles().contains(role)).toList();
  if(!pgvector)return allowed.stream().sorted(Comparator.comparingDouble((Guide g)->score(vector(query),vector(g.id()+" "+g.text()))).reversed()).limit(3).toList();
  // Optional extension provisioned by DBA. Only fixed public guide text is indexed.
  var ids=allowed.stream().map(Guide::id).toList();
  for(var g:allowed)db.update("insert into ai_guide_vectors(id,embedding) values(?,cast(? as vector)) on conflict(id) do update set embedding=excluded.embedding",g.id(),literal(vector(g.id()+" "+g.text())));
  var params=new ArrayList<Object>(ids);params.add(literal(vector(query)));
  var ranked=db.queryForList("select id from ai_guide_vectors where id in ("+String.join(",",Collections.nCopies(ids.size(),"?"))+") order by embedding <=> cast(? as vector),id limit 3",String.class,params.toArray());
  return ranked.stream().map(id->allowed.stream().filter(g->g.id().equals(id)).findFirst().orElseThrow()).toList();
 }
}
