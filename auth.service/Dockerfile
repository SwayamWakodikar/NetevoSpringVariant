# Build Stage
# here we are using JDK to compile
FROM maven:3.10-eclipse-temurin-27 AS build

WORKDIR /app

COPY . .

RUN mvn dependency:go-offline -B

COPY auth.service/src ./src

RUN mvn clean package -DskipTests


# Runtime Stage
FROM eclipse-temurin:27.0.1.0-jre AS runtime

WORKDIR /app

COPY --from=build /app/auth.service/target/auth.service-1.0-SNAPSHOT.jar app.jar

EXPOSE 8081

USER app

ENTRYPOINT ["java","-jar","app.jar"]
