FROM maven:3.9.11-eclipse-temurin-25 AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN mvn -B -DskipTests package
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig fonts-noto-core && rm -rf /var/lib/apt/lists/*
RUN groupadd -r edu && useradd -r -g edu edu
COPY --from=build /src/target/edusphere-api-0.6.0.jar app.jar
USER edu
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
