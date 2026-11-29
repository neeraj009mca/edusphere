package com.edusphere.domain;
import java.util.*;
/** Numeric percent bands, inclusive lower thresholds; compare exact ratios, not rounded percentages. */
public final class GradeRules {
 private GradeRules(){}
 private static NavigableMap<Integer,String> parse(String input){
  if(input==null||input.length()>1500)throw new IllegalArgumentException("Invalid grading bands");
  var bands=new TreeMap<Integer,String>();var labels=new HashSet<String>();
  for(String entry:input.split(",",-1)){
   var pair=entry.strip().split(":",-1);
   if(pair.length!=2||!pair[0].strip().matches("(?:0|[1-9][0-9]?|100)"))throw new IllegalArgumentException("Invalid percentage threshold");
   int threshold=Integer.parseInt(pair[0].strip());String label=pair[1].strip();
   if(!label.matches("[A-Za-z0-9][A-Za-z0-9+ -]{0,19}")||!labels.add(label)||bands.putIfAbsent(threshold,label)!=null)throw new IllegalArgumentException("Invalid or repeated grading band");
  }
  if(!bands.containsKey(0)||bands.size()>21)throw new IllegalArgumentException("Grading bands must cover zero through 100");
  return bands;
 }
 public static String canonical(String input){
  var out=new StringJoiner(",");parse(input).forEach((threshold,label)->out.add(threshold+":"+label));return out.toString();
 }
 public static String grade(String bands,int earned,int max){
  Rules.mark(earned,max);
  for(var entry:parse(bands).descendingMap().entrySet())if((long)earned*100>=(long)max*entry.getKey())return entry.getValue();
  throw new IllegalStateException("No grading band");
 }
}
