FROM eclipse-temurin:25-jre-alpine
RUN apk add --no-cache curl \
  && addgroup -g 10001 -S app \
  && adduser -u 10001 -S app -G app
WORKDIR /app
COPY target/dawn-ai-0.0.1-SNAPSHOT-exec.jar app.jar
USER app
EXPOSE 8087
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD curl -f http://localhost:8087/actuator/health || exit 1
ENV JAVA_OPTS="-Xms128m -Xmx256m -Xss256k -XX:+UseSerialGC -XX:MaxMetaspaceSize=128m -XX:ReservedCodeCacheSize=64m -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
