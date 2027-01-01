# Build from the repository root with:
# docker build -f collab.service/Dockerfile -t collab.service .
FROM maven:3.10-eclipse-temurin-27 AS build

WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY collab.service/pom.xml ./collab.service/pom.xml
RUN mvn -B -N -f pom.xml install && mvn -B -f collab.service/pom.xml dependency:go-offline

COPY collab.service/src ./collab.service/src
RUN mvn -B -f collab.service/pom.xml package -DskipTests

FROM eclipse-temurin:27.0.1.0-jre AS runtime

WORKDIR /app
COPY --from=build /workspace/collab.service/target/collab.service-1.0-SNAPSHOT.jar app.jar

EXPOSE 8084

USER app

ENTRYPOINT ["java", "-jar", "app.jar"]
