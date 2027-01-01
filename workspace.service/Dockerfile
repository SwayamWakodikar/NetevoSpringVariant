# Build from the repository root with:
# docker build -f workspace.service/Dockerfile -t workspace-service .
FROM maven:3.10-eclipse-temurin-27 AS build

WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY workspace.service/pom.xml ./workspace.service/pom.xml
RUN mvn -B -N -f pom.xml install && mvn -B -f workspace.service/pom.xml dependency:go-offline

COPY workspace.service/src ./workspace.service/src
RUN mvn -B -f workspace.service/pom.xml package -DskipTests

FROM eclipse-temurin:27.0.1.0-jre AS runtime

WORKDIR /app
COPY --from=build /workspace/workspace.service/target/workspace.service-1.0-SNAPSHOT.jar app.jar

EXPOSE 8083

USER app

ENTRYPOINT ["java", "-jar", "app.jar"]
