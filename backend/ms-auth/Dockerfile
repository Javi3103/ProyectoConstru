FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY lombok.config ./
COPY src ./src
# RNF-09: los tests y el mínimo de cobertura (60 %) se comprueban en cada build
RUN mvn -B verify && awk -F, 'NR>1{m+=$8;c+=$9} END{printf "Cobertura de líneas: %.1f%%\n", 100*c/(m+c)}' target/site/jacoco/jacoco.csv

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
