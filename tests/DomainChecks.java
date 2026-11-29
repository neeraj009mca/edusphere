import com.edusphere.domain.Rules;
import java.util.UUID;
public class DomainChecks {
 static int count;
 static void check(boolean ok){if(!ok)throw new AssertionError("Case "+(count+1));count++;}
 static void rejects(Runnable r){try{r.run();}catch(IllegalArgumentException|java.time.DateTimeException e){count++;return;}throw new AssertionError("Expected rejection case "+(count+1));}
 public static void main(String[] args){
  check(Rules.text("  Green School  ",20).equals("Green School")); rejects(()->Rules.text(null,10));rejects(()->Rules.text("  ",10));rejects(()->Rules.text("abc",2));
  UUID id=UUID.randomUUID();check(Rules.uuid(id.toString()).equals(id));rejects(()->Rules.uuid(null));rejects(()->Rules.uuid("not-id"));
  check(Rules.date("2024-02-29").getDayOfMonth()==29);rejects(()->Rules.date("2026-02-29"));rejects(()->Rules.date(null));
  check(Rules.amount(1)==1);check(Rules.amount(100_000_000_000L)==100_000_000_000L);rejects(()->Rules.amount(0));rejects(()->Rules.amount(-1));rejects(()->Rules.amount(Long.MAX_VALUE));
  check(Rules.payment(1000,0,300)==300);check(Rules.payment(1000,300,700)==1000);rejects(()->Rules.payment(1000,300,701));rejects(()->Rules.payment(1000,1000,1));rejects(()->Rules.payment(1000,-1,1));rejects(()->Rules.payment(0,0,1));rejects(()->Rules.payment(1000,1001,1));
  check(Rules.mark(0,100)==0);check(Rules.mark(100,100)==100);rejects(()->Rules.mark(101,100));rejects(()->Rules.mark(-1,100));rejects(()->Rules.mark(0,0));
  for(String x:new String[]{"PRESENT","ABSENT","LATE","EXCUSED"})check(Rules.attendance(x).equals(x));rejects(()->Rules.attendance("present"));rejects(()->Rules.attendance(null));
  check(Rules.canAdmin("ADMIN"));check(!Rules.canAdmin("TEACHER"));check(!Rules.canAdmin("PARENT"));check(!Rules.canAdmin(null));check(Rules.active("TRIAL"));check(Rules.active("ACTIVE"));check(!Rules.active("SUSPENDED"));check(!Rules.active(null));
  check(Rules.time("09:05").getMinute()==5);rejects(()->Rules.time("9:05"));rejects(()->Rules.time("25:00"));rejects(()->Rules.time(null));
  check(Rules.weekday(1)==1);check(Rules.weekday(7)==7);rejects(()->Rules.weekday(0));rejects(()->Rules.weekday(8));
  Rules.period(Rules.time("09:00"),Rules.time("10:00"));check(true);rejects(()->Rules.period(Rules.time("10:00"),Rules.time("10:00")));rejects(()->Rules.period(Rules.time("11:00"),Rules.time("10:00")));
  check(Rules.stock(5,-5)==0);check(Rules.stock(5,4)==9);rejects(()->Rules.stock(5,-6));rejects(()->Rules.stock(5,0));rejects(()->Rules.stock(Integer.MAX_VALUE,1));rejects(()->Rules.stock(-1,2));
  Rules.loanDates(Rules.date("2026-11-28"),Rules.date("2026-11-28"));check(true);rejects(()->Rules.loanDates(Rules.date("2026-11-28"),Rules.date("2026-11-27")));
  for(String kind:new String[]{"ACCESS","CORRECTION","ERASURE","GRIEVANCE"})check(Rules.privacyKind(kind).equals(kind));rejects(()->Rules.privacyKind("OTHER"));rejects(()->Rules.privacyKind(null));
  System.out.println("Java domain: "+count+" checks passed");
 }
}
