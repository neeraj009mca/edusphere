package com.edusphere.domain;
import java.time.LocalDate;
public final class OperationsRules {
 private OperationsRules(){}
 public static int capacity(int n){if(n<1||n>200)throw new IllegalArgumentException("Invalid capacity");return n;}
 public static boolean hasSpace(int capacity,long used){return used>=0&&used<capacity(capacity);}
 public static long net(long gross,long deductions){Rules.amount(gross);if(deductions<0||deductions>gross)throw new IllegalArgumentException("Invalid deductions");return gross-deductions;}
 public static LocalDate month(LocalDate d){if(d.getDayOfMonth()!=1)throw new IllegalArgumentException("Use first day of month");return d;}
 public static boolean payrollTransition(String from,String to){return "DRAFT".equals(from)&&"APPROVED".equals(to)||"APPROVED".equals(from)&&"PAID".equals(to);}
 public static boolean changedAttendance(String oldStatus,String newStatus){return !Rules.attendance(oldStatus).equals(Rules.attendance(newStatus));}
}
