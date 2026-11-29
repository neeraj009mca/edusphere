package com.edusphere.domain;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
public final class ReleaseRules {
 private ReleaseRules(){}
 public static int supportMinutes(int n){if(n<5||n>60)throw new IllegalArgumentException("Support duration must be 5–60 minutes");return n;}
 public static boolean grantValid(Instant expires,Instant revoked,Instant now){return expires!=null&&revoked==null&&now.isBefore(expires);}
 public static boolean canClose(LocalDate end,LocalDate today){return end.isBefore(today);}
 public static String pdfName(String name){if(name==null||name.length()>120||!name.matches("[A-Za-z0-9][A-Za-z0-9 ._-]*\\.pdf"))throw new IllegalArgumentException("PDF filename required");return name;}
 public static byte[] pdf(byte[] data){if(data==null||data.length<5||data.length>2097152||data[0]!='%'||data[1]!='P'||data[2]!='D'||data[3]!='F'||data[4]!='-')throw new IllegalArgumentException("PDF up to 2 MiB required");return data;}
 public static String sha256(byte[] data){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));}catch(java.security.GeneralSecurityException e){throw new IllegalStateException(e);}}
 public static String hmac(byte[] raw,String secret){try{Mac mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));return HexFormat.of().formatHex(mac.doFinal(raw));}catch(java.security.GeneralSecurityException e){throw new IllegalStateException(e);}}
 public static boolean validSignature(byte[] raw,String secret,String signature){if(raw==null||raw.length>262144||secret==null||secret.isBlank()||signature==null||!signature.matches("[0-9a-f]{64}"))return false;return MessageDigest.isEqual(hmac(raw,secret).getBytes(StandardCharsets.US_ASCII),signature.getBytes(StandardCharsets.US_ASCII));}
 public static boolean settlementMatches(long expected,long received,String currency,String state){return expected>0&&expected==received&&"INR".equals(currency)&&"captured".equals(state);}
}
