package com.edusphere.school;
import com.edusphere.domain.ReleaseRules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;
@RestController @RequestMapping("/api/v1/t/{t}/documents")
public class DocumentController {
 private final JdbcTemplate db;private final TenantService scope;private final String scanner;private final int port;private final PrivateDocumentStore storage;
 public DocumentController(JdbcTemplate db,TenantService scope,@Value("${edusphere.scanner-host:}") String scanner,@Value("${edusphere.scanner-port:3310}") int port,PrivateDocumentStore storage){this.db=db;this.scope=scope;this.scanner=scanner;this.port=port;this.storage=storage;}
 private void scan(byte[] bytes){if(scanner.isBlank())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Scanner not configured");try(Socket socket=new Socket()){socket.connect(new InetSocketAddress(scanner,port),3000);socket.setSoTimeout(15000);var out=new DataOutputStream(socket.getOutputStream());out.write("zINSTREAM\0".getBytes(StandardCharsets.US_ASCII));out.writeInt(bytes.length);out.write(bytes);out.writeInt(0);out.flush();var in=socket.getInputStream();var response=new ByteArrayOutputStream();boolean ended=false;for(int i=0;i<4096;i++){int b=in.read();if(b==0){ended=true;break;}if(b<0)break;response.write(b);}if(!ended||!response.toString(StandardCharsets.US_ASCII).equals("stream: OK"))throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,"Document did not pass malware scan");}catch(IOException e){throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Scanner unavailable");}}
 @PostMapping(consumes=MediaType.MULTIPART_FORM_DATA_VALUE) public Object upload(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@RequestParam UUID studentId,@RequestParam("file") MultipartFile file) throws IOException {if(file.getSize()>2097152||file.getSize()<5)throw new IllegalArgumentException();String name=ReleaseRules.pdfName(file.getOriginalFilename());byte[] bytes=ReleaseRules.pdf(file.getBytes());return scope.inTenant(t,j.getSubject(),true,()->{if(db.queryForObject("select count(*) from students where id=?",Long.class,studentId)!=1)throw TenantService.denied();UUID id=UUID.randomUUID();String digest=ReleaseRules.sha256(bytes);
 if(scanner.isBlank())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Scanner not configured");
 if(storage.cloud()){String version=storage.quarantineAndRelease(t,id,bytes,()->scan(bytes));db.update("insert into student_documents(tenant_id,id,student_id,filename,content,digest,uploaded_by,storage_mode,object_version) values(?,?,?,?,null,?,?,?,?)",t,id,studentId,name,digest,j.getSubject(),"S3",version);}
 else{scan(bytes);db.update("insert into student_documents(tenant_id,id,student_id,filename,content,digest,uploaded_by) values(?,?,?,?,?,?,?)",t,id,studentId,name,bytes,digest,j.getSubject());}scope.audit(t,j.getSubject(),"DOCUMENT_UPLOADED",id);return Map.of("id",id);});}
 @GetMapping public Object list(@AuthenticationPrincipal Jwt j,@PathVariable UUID t){return scope.inTenant(t,j.getSubject(),true,()->db.queryForList("select id,student_id,filename,digest,created_at from student_documents order by created_at desc limit 200"));}
 @GetMapping("/{id}") public ResponseEntity<byte[]> download(@AuthenticationPrincipal Jwt j,@PathVariable UUID t,@PathVariable UUID id){return scope.inTenant(t,j.getSubject(),true,()->{var rows=db.queryForList("select filename,content,digest,storage_mode,object_version from student_documents where id=?",id);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Document not found");var row=rows.getFirst();byte[] data="S3".equals(row.get("storage_mode"))?storage.read(t,id,(String)row.get("object_version"),(String)row.get("digest")):(byte[])row.get("content");scope.audit(t,j.getSubject(),"DOCUMENT_DOWNLOADED",id);return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename((String)row.get("filename")).build().toString()).header("X-Content-Type-Options","nosniff").header(HttpHeaders.CACHE_CONTROL,"no-store").contentType(MediaType.APPLICATION_OCTET_STREAM).body(data);});}
}
