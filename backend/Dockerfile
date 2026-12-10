FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
RUN --mount=type=cache,target=/root/.m2 mvn -B verify
FROM eclipse-temurin:17-jre-alpine
RUN apk add --no-cache ffmpeg bash
COPY gigachat-root.crt /tmp/gigachat-root.crt
RUN keytool -importcert -noprompt -cacerts -storepass changeit -alias gigachat-russian-root -file /tmp/gigachat-root.crt
COPY --from=build /build/target/mediary-1.0.jar /app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
