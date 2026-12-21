FROM maven:3.9-eclipse-temurin-21 AS compilar
WORKDIR /repo
COPY pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY src/main ./src/main
RUN mvn -q -B package -Dmaven.test.skip=true

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=compilar /repo/target/servidor.jar ./
USER 1000
EXPOSE 8080
CMD ["java", "-XX:MaxRAMPercentage=60", "-jar", "servidor.jar"]
