# Stage 1: build
FROM golang:1.22-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /notification ./cmd/main.go

# Stage 2: minimal runtime (~15 MB vs 768 MB for the Java image)
FROM alpine:3.19
RUN addgroup -g 10001 -S app && adduser -u 10001 -S app -G app
WORKDIR /app
COPY --from=builder /notification /app/notification
# Templates are embedded via //go:embed, so no separate copy needed.
USER 10001
EXPOSE 8090
ENTRYPOINT ["/app/notification"]
