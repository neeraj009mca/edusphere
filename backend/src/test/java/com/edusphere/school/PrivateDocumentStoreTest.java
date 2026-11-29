package com.edusphere.school;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;
class PrivateDocumentStoreTest {
 private final UUID tenant=UUID.randomUUID(),id=UUID.randomUUID();
 private final byte[] pdf="%PDF-1.4 test".getBytes(StandardCharsets.US_ASCII);
 private final S3Client client=mock(S3Client.class);
 private final PrivateDocumentStore store=new PrivateDocumentStore(client,"private-docs","123456789012");
 @Test void quarantineBeforeScanAndRelease(){
  when(client.putObject(any(PutObjectRequest.class),any(RequestBody.class))).thenReturn(PutObjectResponse.builder().versionId("qv").build(),PutObjectResponse.builder().versionId("rv").build());
  assertEquals("rv",store.quarantineAndRelease(tenant,id,pdf,()->verify(client,times(1)).putObject(any(PutObjectRequest.class),any(RequestBody.class))));
  var captor=ArgumentCaptor.forClass(PutObjectRequest.class);
  verify(client,times(2)).putObject(captor.capture(),any(RequestBody.class));
  assertEquals("quarantine/"+tenant+"/"+id+".pdf",captor.getAllValues().get(0).key());
  assertEquals("released/"+tenant+"/"+id+".pdf",captor.getAllValues().get(1).key());
  assertEquals("123456789012",captor.getAllValues().get(1).expectedBucketOwner());
  assertTrue(captor.getAllValues().stream().allMatch(req->req.serverSideEncryption()==ServerSideEncryption.AWS_KMS));
 }
 @Test void failedScanNeverReleases(){
  when(client.putObject(any(PutObjectRequest.class),any(RequestBody.class))).thenReturn(PutObjectResponse.builder().versionId("qv").build());
  assertThrows(IllegalStateException.class,()->store.quarantineAndRelease(tenant,id,pdf,()->{throw new IllegalStateException("scanner unavailable");}));
  verify(client,times(1)).putObject(any(PutObjectRequest.class),any(RequestBody.class));
 }
 @Test void unversionedBucketFailsClosed(){
  when(client.putObject(any(PutObjectRequest.class),any(RequestBody.class))).thenReturn(PutObjectResponse.builder().build());
  assertThrows(ResponseStatusException.class,()->store.quarantineAndRelease(tenant,id,pdf,()->fail("must not scan/release")));
  verify(client,times(1)).putObject(any(PutObjectRequest.class),any(RequestBody.class));
 }
 @Test void keysSeparateTenants(){assertNotEquals(PrivateDocumentStore.key(tenant,id,false),PrivateDocumentStore.key(UUID.randomUUID(),id,false));}
}
