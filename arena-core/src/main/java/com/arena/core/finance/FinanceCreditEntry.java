package com.arena.core.finance;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="finance_credit_entry") @lombok.Getter @lombok.Setter
public class FinanceCreditEntry {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;
 @Column(length=16) private String accountKind;
 private Long accountId;
 private Long fundingPaymentId;
 @Column(length=24) private String kind;
 @Column(precision=12,scale=2) private BigDecimal amount;
 @Column(length=3) private String currency;
 @Column(length=16) private String sourceKind;
 private Long sourceId;
 private Long recordedBy;
 private LocalDateTime recordedAt;
}
