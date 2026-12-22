package com.dawn.common.exception;

import io.jsonwebtoken.JwtException;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import com.dawn.common.exception.payload.ExceptionMessage;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.ZonedDateTime;

@RestControllerAdvice
@Slf4j
public class ApiExceptionHandler {


    private static final HttpStatus DEFAULT_STATUS = HttpStatus.BAD_REQUEST;

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ExceptionMessage> handleApiRequestException(ApiException e) {
        log.warn("**ApiExceptionHandler: status={}, message={}", e.getStatus(), e.getMessage(), e);
        return buildResponse(e.getStatus(), e.getMessage());
    }

    //
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ExceptionMessage> handlerValidationException(final MethodArgumentNotValidException ex) {
        String errorMsg = ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .findFirst()
                .orElse("Invalid request");
        return buildResponse(DEFAULT_STATUS, errorMsg);
    }

    //
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ExceptionMessage> handlerConstraintViolationException(final ConstraintViolationException ex) {
        String errorMsg = ex.getConstraintViolations()
                .stream()
                .map(err -> err.getPropertyPath() + ": " + err.getMessage())
                .findFirst()
                .orElse("Invalid parameter");
        return buildResponse(DEFAULT_STATUS, errorMsg);
    }

    //
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ExceptionMessage> handlerMethodValidationException(final HandlerMethodValidationException ex) {
        String errorMsg = ex.getParameterValidationResults()
                .stream()
                .flatMap(r -> r.getResolvableErrors().stream())
                .map(err -> err.getDefaultMessage() != null ? err.getDefaultMessage() : "Invalid parameter")
                .findFirst()
                .orElse("Invalid parameter");
        return buildResponse(DEFAULT_STATUS, errorMsg);
    }

    //  501 Not Implemented (webhook/provider not yet supported)
    @ExceptionHandler(UnsupportedOperationException.class)
    public ResponseEntity<ExceptionMessage> handlerUnsupported(final UnsupportedOperationException ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "Not implemented";
        return buildResponse(HttpStatus.NOT_IMPLEMENTED, msg);
    }

    //  403 Forbidden (Spring Security 6+: AuthorizationDeniedException from @PreAuthorize)
    @ExceptionHandler({
            AccessDeniedException.class,
            AuthorizationDeniedException.class
    })
    public ResponseEntity<ExceptionMessage> handlerAccessDenied(final Exception ex) {
        return buildResponse(HttpStatus.FORBIDDEN, "You don't have permission to access this resource");
    }

    //  405 Method Not Allowed
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ExceptionMessage> handlerMethodNotSupported(
            final HttpRequestMethodNotSupportedException ex) {
        return buildResponse(HttpStatus.METHOD_NOT_ALLOWED, ex.getMessage());
    }

    //  400 Missing param / type mismatch
    @ExceptionHandler({
            MissingServletRequestParameterException.class,
            MethodArgumentTypeMismatchException.class
    })
    public ResponseEntity<ExceptionMessage> handlerBadParam(final Exception ex) {
        return buildResponse(DEFAULT_STATUS, ex.getMessage());
    }

    //  503 Redis down: fail-closed for writes (reads already fall back to DB in service)
    @ExceptionHandler({
            RedisConnectionFailureException.class,
            QueryTimeoutException.class
    })
    public ResponseEntity<ExceptionMessage> handlerRedisDown(final Exception ex) {
        log.error("Redis unavailable", ex);
        return buildResponse(HttpStatus.SERVICE_UNAVAILABLE, "Service temporarily unavailable, please retry");
    }

    //  404 route not found (Spring static resource fallback)
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ExceptionMessage> handlerNoResource(
            final NoResourceFoundException ex) {
        return buildResponse(HttpStatus.NOT_FOUND, "Not found");
    }

    //  400 malformed JSON body (unknown enum, type mismatch, missing field)
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ExceptionMessage> handlerNotReadable(
            final HttpMessageNotReadableException ex) {
        log.error("Malformed request body", ex);
        return buildResponse(DEFAULT_STATUS, "Malformed request body");
    }

    //  409 concurrent write on same row (optimistic-lock retries exhausted) — client should retry
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ExceptionMessage> handlerOptimisticLock(
            final ObjectOptimisticLockingFailureException ex) {
        log.warn("Concurrent write conflict", ex);
        return buildResponse(HttpStatus.CONFLICT, "Conflict, please retry");
    }

    //  400 DB constraint violation (FK/unique) — usually invalid reference id
    // log full stack: root cause is often wrapped in multiple layers (flushed after exception)
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ExceptionMessage> handlerDataIntegrity(
            final DataIntegrityViolationException ex) {
        log.error("Data integrity violation", ex);
        return buildResponse(DEFAULT_STATUS, "Invalid request: referenced data does not exist");
    }

    //  401 Invalid or expired JWT
    @ExceptionHandler(JwtException.class)
    public ResponseEntity<ExceptionMessage> handleJwtException(final JwtException ex) {
        log.warn("Invalid JWT token: {}", ex.getMessage());
        return buildResponse(HttpStatus.UNAUTHORIZED, "Invalid or expired token");
    }

    //  400 Bad argument / state
    @ExceptionHandler({
            IllegalArgumentException.class,
            IllegalStateException.class
    })
    public ResponseEntity<ExceptionMessage> handleBadRequestExceptions(final RuntimeException ex) {
        log.warn("Bad request: {}", ex.getMessage());
        return buildResponse(DEFAULT_STATUS, ex.getMessage() != null ? ex.getMessage() : "Invalid request parameter");
    }

    //  500 Error
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ExceptionMessage> handleAllException(final Exception ex) {
        log.error("Unhandled exception", ex);
        String errorMsg = "Internal server error";
        return buildResponse(HttpStatus.INTERNAL_SERVER_ERROR, errorMsg);
    }

    private ResponseEntity<ExceptionMessage> buildResponse(HttpStatus status, String message) {
        ExceptionMessage response = ExceptionMessage
                .builder()
                .timestamp(ZonedDateTime.now())
                .status(status.value())
                .message(message)
                .build();
        return new ResponseEntity<>(response, status);
    }
}