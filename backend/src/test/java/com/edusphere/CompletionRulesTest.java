package com.edusphere;
import com.edusphere.domain.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class CompletionRulesTest {
 @Test void refundCannotExceedRemainingPayment(){assertEquals(3000,CompletionRules.refund(4000,0,4000,1000));assertThrows(IllegalArgumentException.class,()->CompletionRules.refund(4000,1000,4000,3001));}
 @Test void duplicateImportRejected(){assertThrows(IllegalArgumentException.class,()->ImportRules.parse("X\tFirst\nX\tSecond"));}
 @Test void malformedBoundaryColumnsRejected(){
  for(String raw:java.util.List.of("X\tName\t","\tX\tName","X\tName\t\r\n","X\tName\n\n","\nX\tName","X\t"))
   assertThrows(IllegalArgumentException.class,()->ImportRules.parse(raw));
 }
 @Test void ordinaryTerminalNewlineAccepted(){assertEquals(2,ImportRules.parse("A\tOne\r\nB\tTwo\r\n").size());}
 @Test void importDigestUnambiguous(){assertNotEquals(ImportRules.digest("ab","c"),ImportRules.digest("a","bc"));}
 @Test void periodAndColorValidated(){assertThrows(IllegalArgumentException.class,()->CompletionRules.period(21));assertThrows(IllegalArgumentException.class,()->CompletionRules.color("url(x)"));}
}
