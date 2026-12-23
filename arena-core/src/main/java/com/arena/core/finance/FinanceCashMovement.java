package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.math.BigDecimal;
@Entity @Table(name="finance_cash_movement") @lombok.Getter @lombok.Setter
public class FinanceCashMovement {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;
 @Column(length=16) private String kind;
 @Column(length=3) private String currency;
 @Column(precision=12,scale=2) private BigDecimal amount;
 @Column(length=80) private String fromCustody;
 @Column(length=80) private String toCustody;
 private Long senderId;private Long receiverId;
 @Column(length=16) private String state;
 @Column(length=500) private String reason;
 @Column(length=500) private String acknowledgmentReason;
 private LocalDateTime recordedAt;private LocalDateTime acceptedAt;
 @Version private Long version;
}
