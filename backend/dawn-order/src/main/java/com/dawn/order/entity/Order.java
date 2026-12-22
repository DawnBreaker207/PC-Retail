package com.dawn.order.entity;

import com.dawn.common.entity.AbstractMappedEntity;
import com.dawn.order.entity.enums.CreatedByType;
import com.dawn.order.entity.enums.PaymentMethod;
import com.dawn.order.entity.enums.PaymentStatus;
import io.swagger.v3.oas.annotations.Hidden;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "orders", uniqueConstraints = {
        // prevents order enumeration by idempotency key; allows same key across different users
        @UniqueConstraint(name = "uq_orders_user_idempotency", columnNames = {"user_id", "idempotency_key"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
@Hidden
@EqualsAndHashCode(callSuper = true)
@ToString(callSuper = true)
public class Order extends AbstractMappedEntity {

    @Column(name = "user_id")
    private Long userId;

    // Guest checkout: user_id null, contact info stored directly
    @Column(name = "guest_email", length = 255)
    private String guestEmail;

    @Column(name = "guest_phone", length = 20)
    private String guestPhone;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "shipping_address", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> shippingAddress;

    @Column(name = "total_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "tax_amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    @Builder.Default
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Column(name = "reserved_until")
    private Instant reservedUntil;

    @Column(name = "idempotency_key", nullable = false, length = 100)
    private String idempotencyKey;

    @Column(name = "created_by_type", nullable = false, length = 20)
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private CreatedByType createdByType = CreatedByType.SELF;

    @Column(name = "assisted_by_staff_id")
    private Long assistedByStaffId;

    @Column(name = "invoice_requested", nullable = false)
    @Builder.Default
    private boolean invoiceRequested = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 20)
    @Builder.Default
    private PaymentMethod paymentMethod = PaymentMethod.ONLINE;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "tax_info", columnDefinition = "jsonb")
    private Map<String, Object> taxInfo;
}
