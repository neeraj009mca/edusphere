package com.edusphere;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class EduSphereApplication {
 public static void main(String[] args) {
  if("true".equals(System.getenv("MIGRATION_ONLY"))){
   String url=java.util.Objects.requireNonNull(System.getenv("DB_URL"),"DB_URL required"),user=java.util.Objects.requireNonNull(System.getenv("MIGRATION_USER"),"MIGRATION_USER required"),password=java.util.Objects.requireNonNull(System.getenv("MIGRATION_PASSWORD"),"MIGRATION_PASSWORD required");
   if(!"edu_owner".equals(user)||password.isBlank())throw new IllegalStateException("Restricted migration identity required");
   org.flywaydb.core.Flyway.configure().dataSource(url,user,password).load().migrate();
   return;
  }
  SpringApplication.run(EduSphereApplication.class,args);
 }
}
