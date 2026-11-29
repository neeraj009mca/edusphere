FROM maven:3.9.11-eclipse-temurin-25 AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN mvn -B -DskipTests package
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig fonts-noto-core curl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN curl --fail --silent --show-error --location https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o /app/rds-ca.pem && grep -q 'BEGIN CERTIFICATE' /app/rds-ca.pem && chmod 0444 /app/rds-ca.pem
RUN groupadd -r edu && useradd -r -g edu edu
COPY --from=build /src/target/edusphere-api-0.6.0.jar app.jar
USER edu
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
