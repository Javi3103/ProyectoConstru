FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
# RNF-09: los tests y el mínimo de cobertura (60 %) se comprueban en cada build
RUN mvn -B verify && awk -F, 'NR>1{m+=$8;c+=$9} END{printf "Cobertura de líneas: %.1f%%\n", 100*c/(m+c)}' target/site/jacoco/jacoco.csv

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh
ENV SSL_KEYSTORE_PATH=/certs/gateway.p12
# 8443: API por HTTPS · 8080: solo redirige a HTTPS
EXPOSE 8443 8080
ENTRYPOINT ["/app/docker-entrypoint.sh"]
