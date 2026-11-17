# Stage 1: Build Go binary
FROM golang:1.22-alpine AS builder
WORKDIR /build

# Download deps first (layer cached until go.mod/go.sum change)
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /gateway ./cmd/main.go

# Stage 2: Minimal runtime image
# Using alpine (not distroless) because net/crypto require libc DNS resolver on some platforms
FROM alpine:3.19
RUN apk add --no-cache ca-certificates tzdata

# Non-root user matching K8s securityContext.runAsUser: 10001
RUN addgroup -g 10001 -S appgroup && adduser -u 10001 -S appuser -G appgroup

COPY --from=builder /gateway /gateway

USER appuser
EXPOSE 8080
CMD ["/gateway"]
