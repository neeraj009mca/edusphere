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
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.*;
import software.amazon.awssdk.core.ResponseInputStream;
import com.edusphere.domain.ReleaseRules;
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
 @Test void signedLinksDisabledByDefault(){assertThrows(ResponseStatusException.class,()->store.signedDownload(tenant,id,"version",ReleaseRules.sha256(pdf)));verifyNoInteractions(client);}
 @Test @SuppressWarnings("unchecked") void signedLinkPinsVerifiedVersionAndExpiry() throws Exception{
  var signer=mock(S3Presigner.class);var signed=mock(PresignedGetObjectRequest.class);var input=(ResponseInputStream<GetObjectResponse>)mock(ResponseInputStream.class);
  when(client.getObject(any(GetObjectRequest.class))).thenReturn(input);when(input.readNBytes(2097153)).thenReturn(pdf);
  when(signer.presignGetObject(any(GetObjectPresignRequest.class))).thenReturn(signed);when(signed.isBrowserExecutable()).thenReturn(true);when(signed.url()).thenReturn(java.net.URI.create("https://private-docs.s3.amazonaws.com/released/test?X-Amz-Signature=synthetic").toURL());
  var enabled=new PrivateDocumentStore(client,signer,"private-docs","123456789012");
  assertTrue(enabled.signedDownload(tenant,id,"rv",ReleaseRules.sha256(pdf)).startsWith("https://"));
  var read=ArgumentCaptor.forClass(GetObjectRequest.class);verify(client).getObject(read.capture());assertEquals("123456789012",read.getValue().expectedBucketOwner());
  var cap=ArgumentCaptor.forClass(GetObjectPresignRequest.class);verify(signer).presignGetObject(cap.capture());assertEquals(java.time.Duration.ofSeconds(60),cap.getValue().signatureDuration());assertEquals("rv",cap.getValue().getObjectRequest().versionId());assertEquals(PrivateDocumentStore.key(tenant,id,false),cap.getValue().getObjectRequest().key());
  assertThrows(ResponseStatusException.class,()->enabled.signedDownload(tenant,id,"rv","wrong-digest"));verify(signer,times(1)).presignGetObject(any(GetObjectPresignRequest.class));
 }
 @Test void keysSeparateTenants(){assertNotEquals(PrivateDocumentStore.key(tenant,id,false),PrivateDocumentStore.key(UUID.randomUUID(),id,false));}
}
