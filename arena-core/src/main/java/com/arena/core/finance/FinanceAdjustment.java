package com.arena.core.finance;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="finance_adjustment") @lombok.Getter @lombok.Setter
public class FinanceAdjustment {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long chargeId;private Long paymentId;
 @Column(length=24) private String kind;
 @Column(precision=12,scale=2) private BigDecimal amount;
 @Column(length=500) private String reason;
 @Column(length=24) private String state="REQUESTED";
 private Long requestedBy;private Long approvedBy;private Long executedBy;
 private LocalDateTime requestedAt;private LocalDateTime approvedAt;private LocalDateTime executedAt;
 private Long correctionPaymentId;
 @Version private Long version;
}
