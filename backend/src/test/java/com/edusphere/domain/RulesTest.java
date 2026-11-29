package com.edusphere.domain;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class RulesTest {
 @Test void paymentAllowsExactBalance(){assertEquals(1000,Rules.payment(1000,300,700));}
 @Test void rejectsOverpayment(){assertThrows(IllegalArgumentException.class,()->Rules.payment(1000,300,701));}
 @Test void rejectsNegativeAmount(){assertThrows(IllegalArgumentException.class,()->Rules.amount(-1));}
 @Test void marksAtBounds(){assertEquals(0,Rules.mark(0,10));assertEquals(10,Rules.mark(10,10));}
 @Test void rejectsInvalidMarks(){assertThrows(IllegalArgumentException.class,()->Rules.mark(11,10));}
 @Test void rejectsInvalidAttendance(){assertThrows(IllegalArgumentException.class,()->Rules.attendance(null));}
 @Test void teacherCannotAdmin(){assertFalse(Rules.canAdmin("TEACHER"));}
 @Test void suspensionDenied(){assertFalse(Rules.active("SUSPENDED"));}
 @Test void blankTextRejected(){assertThrows(IllegalArgumentException.class,()->Rules.text(" ",20));}
 @Test void stockRejectsNegativeBalance(){assertThrows(IllegalArgumentException.class,()->Rules.stock(3,-4));assertEquals(0,Rules.stock(3,-3));}
 @Test void stockRejectsOverflow(){assertThrows(IllegalArgumentException.class,()->Rules.stock(Integer.MAX_VALUE,1));}
 @Test void rejectsReversedPeriod(){assertThrows(IllegalArgumentException.class,()->Rules.period(Rules.time("11:00"),Rules.time("10:00")));}
 @Test void validatesLoanDates(){assertThrows(IllegalArgumentException.class,()->Rules.loanDates(Rules.date("2026-11-28"),Rules.date("2026-11-27")));}
 @Test void validatesPrivacyKind(){assertEquals("ACCESS",Rules.privacyKind("ACCESS"));assertThrows(IllegalArgumentException.class,()->Rules.privacyKind("INVALID"));}
}
