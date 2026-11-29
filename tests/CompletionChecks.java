import com.edusphere.domain.*;
import java.time.LocalDate;
public class CompletionChecks {
 static int count;
 static void check(boolean ok){if(!ok)throw new AssertionError("Check "+(count+1));count++;}
 static void reject(Runnable r){try{r.run();}catch(IllegalArgumentException e){count++;return;}throw new AssertionError("Expected rejection");}
 public static void main(String[] args){
  check(CompletionRules.period(1)==1);check(CompletionRules.period(20)==20);reject(()->CompletionRules.period(0));reject(()->CompletionRules.period(21));
  check(CompletionRules.refund(4000,0,4000,1000)==3000);check(CompletionRules.refund(4000,1000,5000,3000)==2000);check(CompletionRules.refund(4000,0,4000,4000)==0);reject(()->CompletionRules.refund(4000,1000,5000,3001));reject(()->CompletionRules.refund(4000,0,1000,1001));reject(()->CompletionRules.refund(4000,0,4000,0));reject(()->CompletionRules.refund(4000,-1,4000,1));reject(()->CompletionRules.refund(4000,4001,4000,1));
  check(CompletionRules.sameRefund("a","a",100,100));check(!CompletionRules.sameRefund("a","b",100,100));check(!CompletionRules.sameRefund("a","a",100,101));
  check(CompletionRules.color("#AA00BB").equals("#aa00bb"));reject(()->CompletionRules.color("url(x)"));reject(()->CompletionRules.color("#abc"));reject(()->CompletionRules.color(null));
  check(CompletionRules.basis("CONSENT").equals("CONSENT"));check(CompletionRules.basis("OTHER_DOCUMENTED_BASIS").equals("OTHER_DOCUMENTED_BASIS"));reject(()->CompletionRules.basis("UNKNOWN"));reject(()->CompletionRules.basis(null));
  var start=LocalDate.parse("2026-04-01");CompletionRules.dates(start,start.plusDays(1));count++;reject(()->CompletionRules.dates(start,start));reject(()->CompletionRules.dates(start,start.minusDays(1)));
  check(ImportRules.parse("A1\tSynthetic One\nA2\tSynthetic Two").size()==2);check(ImportRules.parse("A1\t Name ").getFirst().name().equals("Name"));reject(()->ImportRules.parse(null));reject(()->ImportRules.parse(""));reject(()->ImportRules.parse("A1"));reject(()->ImportRules.parse("A1\tX\tY"));reject(()->ImportRules.parse("A1\tX\nA1\tY"));reject(()->ImportRules.parse("A1\tX\n\nA2\tY"));reject(()->ImportRules.parse("A".repeat(41)+"\tName"));reject(()->ImportRules.parse("A1\t"+"N".repeat(151)));reject(()->ImportRules.parse("A1\t"+"N".repeat(100001)));
  // Preserve TSV column boundaries even at the beginning/end of the payload.
  reject(()->ImportRules.parse("A1\tX\t"));reject(()->ImportRules.parse("\tA1\tX"));
  reject(()->ImportRules.parse("A1\tX\t\r\n"));reject(()->ImportRules.parse("A1\tX\n\n"));
  reject(()->ImportRules.parse("\nA1\tX"));reject(()->ImportRules.parse("A1\t"));
  check(ImportRules.parse("A1\tX\r\nA2\tY\r\n").size()==2);
  check(ImportRules.parse("A1\tX\n").size()==1);
  var batch=java.util.stream.IntStream.range(0,500).mapToObj(i->"C"+i+"\tName").collect(java.util.stream.Collectors.joining("\n"));
  check(ImportRules.parse(batch+"\n").size()==500);reject(()->ImportRules.parse(batch+"\nEXTRA\tName"));
  check(ImportRules.digest("ab","c").length()==64);check(ImportRules.digest("a","b").equals(ImportRules.digest("a","b")));check(!ImportRules.digest("ab","c").equals(ImportRules.digest("a","bc")));check(!ImportRules.digest("a","b").equals(ImportRules.digest("a","B")));
  System.out.println("Completion domain: "+count+" checks passed");
 }
}
