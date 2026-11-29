package com.edusphere.domain;
import java.time.LocalDate;
import java.util.UUID;
public final class Rules {
 private Rules(){}
 public static String text(String s,int max){if(s==null||s.isBlank()||s.strip().length()>max)throw new IllegalArgumentException("Invalid text (maximum "+max+" characters)");return s.strip();}
 public static UUID uuid(String s){if(s==null)throw new IllegalArgumentException("Missing identifier");return UUID.fromString(s);}
 public static LocalDate date(String s){if(s==null)throw new IllegalArgumentException("Missing date");return LocalDate.parse(s);}
 public static long amount(long v){if(v<=0||v>100_000_000_000L)throw new IllegalArgumentException("Amount out of range");return v;}
 public static long payment(long due,long paid,long incoming){amount(incoming);if(due<=0||paid<0||paid>due||incoming>due-paid)throw new IllegalArgumentException("Payment exceeds outstanding balance");return paid+incoming;}
 public static int mark(int earned,int max){if(max<=0||earned<0||earned>max)throw new IllegalArgumentException("Invalid marks");return earned;}
 public static String attendance(String status){if(!java.util.Set.of("PRESENT","ABSENT","LATE","EXCUSED").contains(status==null?"":status))throw new IllegalArgumentException("Invalid attendance status");return status;}
 public static java.time.LocalTime time(String value){if(value==null||!value.matches("[0-9]{2}:[0-9]{2}"))throw new IllegalArgumentException("Expected HH:mm");return java.time.LocalTime.parse(value);}
 public static int weekday(int value){if(value<1||value>7)throw new IllegalArgumentException("Invalid weekday");return value;}
 public static void period(java.time.LocalTime start,java.time.LocalTime end){if(!end.isAfter(start))throw new IllegalArgumentException("Invalid period");}
 public static int stock(int current,int delta){long next=(long)current+delta;if(current<0||delta==0||next<0||next>Integer.MAX_VALUE)throw new IllegalArgumentException("Invalid stock adjustment");return (int)next;}
 public static void loanDates(LocalDate issued,LocalDate due){if(due.isBefore(issued))throw new IllegalArgumentException("Due date precedes issue date");}
 public static String privacyKind(String kind){if(!java.util.Set.of("ACCESS","CORRECTION","ERASURE","GRIEVANCE").contains(kind==null?"":kind))throw new IllegalArgumentException("Invalid privacy request");return kind;}
 public static boolean canAdmin(String role){return "ADMIN".equals(role);}
 public static boolean active(String status){return "ACTIVE".equals(status)||"TRIAL".equals(status);}
}
