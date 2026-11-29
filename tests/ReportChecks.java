import com.edusphere.domain.ReportPdf;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
public class ReportChecks {
 static int count;static void check(boolean b){if(!b)throw new AssertionError("Report check "+(count+1));count++;}
 static void bad(Runnable r){try{r.run();throw new AssertionError("Expected rejection");}catch(IllegalArgumentException e){count++;}}
 public static void main(String[] args)throws Exception{var lines=new ArrayList<String>();lines.add("Sample student | Grade 7");for(int i=0;i<60;i++)lines.add("Mathematics "+i+" | 85 / 100");byte[] bytes=ReportPdf.render("Sample report card",lines);String raw=new String(bytes,StandardCharsets.ISO_8859_1);check(raw.startsWith("%PDF-1.4"));check(raw.endsWith("%%EOF\n"));check(raw.contains("/Count 3 "));check(raw.contains("/DCTDecode"));int n=raw.lastIndexOf("startxref\n")+10;int offset=Integer.parseInt(raw.substring(n,raw.indexOf('\n',n)));check(raw.startsWith("xref",offset));bad(()->ReportPdf.render("x",Collections.nCopies(501,"a")));bad(()->ReportPdf.render("x",List.of("x".repeat(2001))));bad(()->ReportPdf.render("x".repeat(81),List.of()));check(ReportPdf.render("Empty report",List.of()).length>1000);if(args.length>0)Files.write(Path.of(args[0]),bytes);System.out.println("ReportChecks: "+count+" passed");}
}
