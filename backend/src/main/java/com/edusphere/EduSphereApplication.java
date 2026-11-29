package com.edusphere;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class EduSphereApplication {
 public static void main(String[] args) { SpringApplication.run(EduSphereApplication.class,args); }
}
