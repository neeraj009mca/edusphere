import com.edusphere.domain.OperationsRules;
import java.time.LocalDate;
public class OperationsChecks {
 static int count;
 static void check(boolean x){if(!x)throw new AssertionError("Case "+(count+1));count++;}
 static void reject(Runnable r){try{r.run();}catch(IllegalArgumentException e){count++;return;}throw new AssertionError("Expected rejection");}
 public static void main(String[] args){
 check(OperationsRules.capacity(1)==1);check(OperationsRules.capacity(200)==200);reject(()->OperationsRules.capacity(0));reject(()->OperationsRules.capacity(201));check(OperationsRules.hasSpace(1,0));check(!OperationsRules.hasSpace(1,1));check(!OperationsRules.hasSpace(1,-1));check(!OperationsRules.hasSpace(2,3));
 check(OperationsRules.net(10000,0)==10000);check(OperationsRules.net(10000,10000)==0);check(OperationsRules.net(10000,2000)==8000);reject(()->OperationsRules.net(0,0));reject(()->OperationsRules.net(100,-1));reject(()->OperationsRules.net(100,101));reject(()->OperationsRules.net(Long.MAX_VALUE,0));
 check(OperationsRules.month(LocalDate.parse("2026-11-01")).getDayOfMonth()==1);reject(()->OperationsRules.month(LocalDate.parse("2026-11-02")));
 check(OperationsRules.payrollTransition("DRAFT","APPROVED"));check(OperationsRules.payrollTransition("APPROVED","PAID"));check(!OperationsRules.payrollTransition("DRAFT","PAID"));check(!OperationsRules.payrollTransition("PAID","APPROVED"));check(!OperationsRules.payrollTransition("PAID","PAID"));check(!OperationsRules.payrollTransition(null,"PAID"));
 check(OperationsRules.changedAttendance("PRESENT","ABSENT"));check(!OperationsRules.changedAttendance("PRESENT","PRESENT"));reject(()->OperationsRules.changedAttendance("PRESENT","INVALID"));
 System.out.println("Operations domain: "+count+" checks passed");
 }
}
