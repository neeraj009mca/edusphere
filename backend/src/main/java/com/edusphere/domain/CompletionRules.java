package com.edusphere.domain;
import java.time.LocalDate;
import java.util.Set;
public final class CompletionRules {
 private CompletionRules(){}
 public static int period(int n){if(n<1||n>20)throw new IllegalArgumentException();return n;}
 public static long refund(long payment,long already,long invoicePaid,long amount){Rules.amount(amount);if(payment<=0||already<0||already>payment||invoicePaid<0||amount>payment-already||amount>invoicePaid)throw new IllegalArgumentException();return invoicePaid-amount;}
 public static String color(String value){if(value==null||!value.matches("#[0-9a-fA-F]{6}"))throw new IllegalArgumentException();return value.toLowerCase(java.util.Locale.ROOT);}
 public static String basis(String s){if(!Set.of("CONSENT","OTHER_DOCUMENTED_BASIS").contains(s==null?"":s))throw new IllegalArgumentException();return s;}
 public static void dates(LocalDate start,LocalDate end){if(!end.isAfter(start))throw new IllegalArgumentException();}
 public static boolean sameRefund(Object payment,Object refPayment,long amount,long priorAmount){return payment!=null&&payment.equals(refPayment)&&amount==priorAmount;}
}
