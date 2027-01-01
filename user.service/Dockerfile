# Build from the repository root with:
# docker build -f user.service/Dockerfile -t user.service .
FROM maven:3.10-eclipse-temurin-27 AS build

WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY user.service/pom.xml ./user.service/pom.xml
RUN mvn -B -N -f pom.xml install && mvn -B -f user.service/pom.xml dependency:go-offline

COPY user.service/src ./user.service/src
RUN mvn -B -f user.service/pom.xml package -DskipTests

FROM eclipse-temurin:27.0.1.0-jre AS runtime

WORKDIR /app
COPY --from=build /workspace/user.service/target/user.service-1.0-SNAPSHOT.jar app.jar

EXPOSE 8082

USER app
ENTRYPOINT ["java", "-jar", "app.jar"]
