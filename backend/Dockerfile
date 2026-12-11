FROM maven:3.9.11-eclipse-temurin-25 AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN set -eu; \
    attempt=1; \
    until mvn -B \
        -Dmaven.wagon.http.retryHandler.count=5 \
        -Dmaven.wagon.http.retryHandler.requestSentEnabled=true \
        -DskipTests package; do \
      if [ "$attempt" -ge 3 ]; then exit 1; fi; \
      echo "Maven dependency resolution failed (attempt $attempt/3); retrying in 10 seconds"; \
      attempt=$((attempt + 1)); \
      sleep 10; \
    done
FROM eclipse-temurin:25-jre
WORKDIR /app
# Keep the same signed Ubuntu repositories and package set; use TLS instead of
# port 80, which can be blocked by CI runners and corporate networks.
RUN set -eu; \
    for file in /etc/apt/sources.list /etc/apt/sources.list.d/*.list /etc/apt/sources.list.d/*.sources; do \
      if [ -f "$file" ]; then sed -i 's|http://archive.ubuntu.com/ubuntu|https://archive.ubuntu.com/ubuntu|g; s|http://security.ubuntu.com/ubuntu|https://security.ubuntu.com/ubuntu|g; s|http://ports.ubuntu.com/ubuntu-ports|https://ports.ubuntu.com/ubuntu-ports|g' "$file"; fi; \
    done; \
    apt-get -o Acquire::Retries=2 -o Acquire::https::Timeout=20 -o APT::Update::Error-Mode=any update; \
    apt-get -o Acquire::Retries=2 -o Acquire::https::Timeout=20 install -y --no-install-recommends fontconfig fonts-noto-core curl ca-certificates; \
    rm -rf /var/lib/apt/lists/*
RUN curl --fail --silent --show-error --location https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o /app/rds-ca.pem && grep -q 'BEGIN CERTIFICATE' /app/rds-ca.pem && chmod 0444 /app/rds-ca.pem
RUN groupadd -r edu && useradd -r -g edu edu
COPY --from=build /src/target/edusphere-api-0.6.0.jar app.jar
USER edu
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
