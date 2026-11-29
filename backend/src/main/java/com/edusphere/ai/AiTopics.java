package com.edusphere.ai;
import java.util.*;

final class AiTopics {
 private AiTopics(){}
 static final Map<String,String> TASKS=Map.of(
  "overview","Prepare a concise operations report with facts and suggested checks",
  "attendance","Explain attendance totals and suggest checks",
  "billing","Explain invoice balances and suggest reconciliation checks",
  "homework","Explain the homework workflow",
  "calendar","Explain calendar and family services",
  "privacy","Explain how to raise a privacy request");
 static List<String> allowed(String role){return switch(role){
  case "ADMIN"->List.of("overview","attendance","billing","privacy");
  case "TEACHER"->List.of("homework","attendance","privacy");
  case "PARENT","STUDENT"->List.of("homework","calendar","privacy");
  default->List.of();
 };}
 static String task(String role,String topic){if(!allowed(role).contains(topic))throw new IllegalArgumentException("Unsupported topic");return TASKS.get(topic);}
}
