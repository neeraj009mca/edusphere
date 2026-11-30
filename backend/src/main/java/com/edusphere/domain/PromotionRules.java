package com.edusphere.domain;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
public final class PromotionRules {
 private PromotionRules(){}
 public static String digest(UUID tenant,UUID source,UUID target,Collection<UUID> roster){
  if(source.equals(target)||roster.isEmpty()||roster.size()>200||new HashSet<>(roster).size()!=roster.size())throw new IllegalArgumentException("Invalid promotion roster");
  String payload="promotion-v1\n"+tenant+"\n"+source+"\n"+target+"\n"+String.join("\n",roster.stream().map(UUID::toString).sorted().toList());
  return ReleaseRules.sha256(payload.getBytes(StandardCharsets.UTF_8));
 }
 public static boolean laterYear(LocalDate sourceEnd,LocalDate targetStart,LocalDate today){return targetStart.isAfter(sourceEnd)&&!targetStart.isAfter(today);}
 public static String documentDecision(String decision){if(!Set.of("VERIFIED","REJECTED").contains(decision==null?"":decision))throw new IllegalArgumentException("Invalid review decision");return decision;}
}
