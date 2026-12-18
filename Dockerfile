FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace
COPY .mvn .mvn
COPY pom.xml mvnw ./
COPY src src
RUN --mount=type=cache,target=/root/.m2 sh mvnw -B verify

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
RUN groupadd --system waymark && useradd --system --gid waymark waymark \
    && mkdir -p /app/data && chown waymark:waymark /app/data
COPY --from=build /workspace/target/waymark.jar ./waymark.jar
COPY deploy/start.sh ./start.sh
USER waymark
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "/app/start.sh"]
