package com.edusphere.school;

import com.edusphere.domain.ReleaseRules;
import java.io.IOException;
import java.time.Duration;
import java.util.UUID;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.model.*;

@Service
public class PrivateDocumentStore {
 private static final int MAX=2097152;
 private final S3Client client;
 private final S3Presigner presigner;
 static final int SIGNED_SECONDS=60;
 private final String bucket,owner;
 @org.springframework.beans.factory.annotation.Autowired
 public PrivateDocumentStore(@Value("${edusphere.document-storage:database}") String mode,@Value("${edusphere.document-bucket:}") String bucket,@Value("${edusphere.document-region:ap-south-1}") String region,@Value("${edusphere.document-bucket-owner:}") String owner,@Value("${edusphere.document-signed-downloads-enabled:false}") boolean signedDownloads){
  if(!"database".equals(mode)&&!"s3".equals(mode))throw new IllegalStateException("Unknown document storage mode");
  this.bucket=bucket;this.owner=owner;
  if("s3".equals(mode)){
   if(!bucket.matches("[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]")||!owner.matches("[0-9]{12}"))throw new IllegalStateException("Private S3 bucket and expected owner required");
   client=S3Client.builder().region(Region.of(region)).httpClientBuilder(UrlConnectionHttpClient.builder().connectionTimeout(Duration.ofSeconds(5)).socketTimeout(Duration.ofSeconds(15))).overrideConfiguration(c->c.apiCallTimeout(Duration.ofSeconds(30)).apiCallAttemptTimeout(Duration.ofSeconds(20))).build();
   presigner=signedDownloads?S3Presigner.builder().region(Region.of(region)).build():null;
  }else{if(signedDownloads)throw new IllegalStateException("Signed downloads require S3 mode");client=null;presigner=null;}
 }
 // Test constructor does not configure credentials or access AWS.
 PrivateDocumentStore(S3Client client,String bucket,String owner){this(client,null,bucket,owner);}
 PrivateDocumentStore(S3Client client,S3Presigner presigner,String bucket,String owner){this.client=client;this.presigner=presigner;this.bucket=bucket;this.owner=owner;}
 public boolean cloud(){return client!=null;}
 static String key(UUID tenant,UUID document,boolean quarantine){return (quarantine?"quarantine/":"released/")+tenant+"/"+document+".pdf";}
 private static ResponseStatusException unavailable(){return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Private document storage unavailable");}
 private String put(UUID tenant,UUID id,boolean quarantine,byte[] bytes){
  try{
   var response=client.putObject(PutObjectRequest.builder().bucket(bucket).expectedBucketOwner(owner).key(key(tenant,id,quarantine)).contentType("application/octet-stream").serverSideEncryption(ServerSideEncryption.AWS_KMS).build(),RequestBody.fromBytes(bytes));
   String version=response.versionId();
   if(version==null||version.isBlank()||"null".equals(version)||version.length()>1024)throw unavailable();
   return version;
  }catch(SdkException e){throw unavailable();}
 }
 public String quarantineAndRelease(UUID tenant,UUID id,byte[] bytes,Runnable scan){
  if(!cloud())throw unavailable();
  if(bytes==null||bytes.length<5||bytes.length>MAX)throw new IllegalArgumentException("Invalid document size");
  put(tenant,id,true,bytes);
  // Only the very same in-memory bytes are scanned and published. A failed scanner never reaches the release put.
  scan.run();
  return put(tenant,id,false,bytes);
 }
 public byte[] read(UUID tenant,UUID id,String version,String digest){
  if(!cloud()||version==null||version.isBlank())throw unavailable();
  try(var input=client.getObject(GetObjectRequest.builder().bucket(bucket).expectedBucketOwner(owner).key(key(tenant,id,false)).versionId(version).build())){
   byte[] data=input.readNBytes(MAX+1);
   if(data.length<5||data.length>MAX||!ReleaseRules.sha256(data).equals(digest))throw unavailable();
   return data;
  }catch(SdkException|IOException e){throw unavailable();}
 }
 public String signedDownload(UUID tenant,UUID id,String version,String digest){
  if(!cloud()||presigner==null)throw unavailable();
  // Verify the released version and expected bucket owner before issuing a short-lived bearer URL.
  read(tenant,id,version,digest);
  try{var signed=presigner.presignGetObject(GetObjectPresignRequest.builder().signatureDuration(Duration.ofSeconds(SIGNED_SECONDS)).getObjectRequest(GetObjectRequest.builder().bucket(bucket).key(key(tenant,id,false)).versionId(version).responseContentType("application/octet-stream").responseContentDisposition("attachment; filename=\"student-document.pdf\"").responseCacheControl("no-store").build()).build());
   if(!signed.isBrowserExecutable()||!"https".equals(signed.url().getProtocol())||signed.url().getUserInfo()!=null)throw unavailable();
   return signed.url().toExternalForm();
  }catch(SdkException e){throw unavailable();}
 }
 @PreDestroy void close(){if(presigner!=null)presigner.close();if(client!=null)client.close();}
}
