package com.dawn.common.idempotency;

import com.dawn.common.exception.wrapper.ConflictException;
import java.lang.reflect.Method;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.core.ParameterNameDiscoverer;
import org.springframework.core.annotation.Order;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.expression.Expression;
import org.springframework.expression.ExpressionParser;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.expression.spel.support.StandardEvaluationContext;
import org.springframework.stereotype.Component;

/**
 * Spring AOP Aspect providing distributed idempotency protection backed by Redis SET NX EX.
 */
@Slf4j
@Aspect
@Component
@Order(5)
@RequiredArgsConstructor
@ConditionalOnBean(StringRedisTemplate.class)
public class DistributedIdempotencyAspect {

    private final StringRedisTemplate redis;
    private final ExpressionParser parser = new SpelExpressionParser();
    private final ParameterNameDiscoverer paramDiscoverer = new DefaultParameterNameDiscoverer();

    @Around("@annotation(idempotent)")
    public Object enforceIdempotency(ProceedingJoinPoint joinPoint, DistributedIdempotent idempotent) throws Throwable {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        Method method = signature.getMethod();

        String resolvedKey = resolveSpelKey(method, joinPoint.getArgs(), idempotent.key());
        if (resolvedKey == null || resolvedKey.isBlank()) {
            return joinPoint.proceed();
        }

        String fullRedisKey = idempotent.prefix() + resolvedKey;
        Duration ttl = Duration.ofSeconds(idempotent.ttlSeconds());

        Boolean acquired = redis.opsForValue().setIfAbsent(fullRedisKey, "IN_FLIGHT", ttl);
        if (Boolean.FALSE.equals(acquired)) {
            log.warn("Concurrent duplicate request detected for key: {}", fullRedisKey);
            throw new ConflictException("Duplicate or concurrent request in progress");
        }

        try {
            Object result = joinPoint.proceed();
            redis.opsForValue().set(fullRedisKey, "COMPLETED", ttl);
            return result;
        } catch (Throwable t) {
            redis.delete(fullRedisKey);
            throw t;
        }
    }

    private String resolveSpelKey(Method method, Object[] args, String spelExpression) {
        if (spelExpression == null || spelExpression.isBlank()) {
            return null;
        }

        StandardEvaluationContext context = new StandardEvaluationContext();
        String[] paramNames = paramDiscoverer.getParameterNames(method);
        for (int i = 0; i < args.length; i++) {
            context.setVariable("p" + i, args[i]);
            if (paramNames != null && i < paramNames.length) {
                context.setVariable(paramNames[i], args[i]);
            }
        }

        Expression expression = parser.parseExpression(spelExpression);
        Object value = expression.getValue(context);
        return value != null ? value.toString() : null;
    }
}
