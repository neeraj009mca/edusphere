package com.edusphere.domain;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
public final class ImportRules {
 private ImportRules(){}
 public record Entry(String code,String name){}
 public static List<Entry> parse(String text){
  if(text==null||text.length()>100000||text.isBlank())throw new IllegalArgumentException("Invalid import size");
  // Remove only one terminal record separator, never a tab or an empty field.
  // A second terminal newline is an empty record and must be rejected.
  String normalized=text.replaceFirst("\\R\\z", "");
  String[] lines=normalized.split("\\R",-1);if(lines.length>500)throw new IllegalArgumentException("Limit 500 rows");
  List<Entry> out=new ArrayList<>();Set<String> seen=new HashSet<>();
  for(int i=0;i<lines.length;i++){
   String[] cells=lines[i].split("\\t",-1);if(cells.length!=2)throw new IllegalArgumentException("Row "+(i+1)+": expected code, tab, name");
   String code,name;try{code=Rules.text(cells[0],40);name=Rules.text(cells[1],150);}catch(IllegalArgumentException e){throw new IllegalArgumentException("Row "+(i+1)+": invalid code or name");}
   if(!seen.add(code))throw new IllegalArgumentException("Row "+(i+1)+": duplicate code");out.add(new Entry(code,name));
  }return List.copyOf(out);
 }
 public static String digest(String... values){try{var md=MessageDigest.getInstance("SHA-256");for(String value:values){byte[] b=value.getBytes(StandardCharsets.UTF_8);md.update(java.nio.ByteBuffer.allocate(4).putInt(b.length).array());md.update(b);}return HexFormat.of().formatHex(md.digest());}catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}}
}
