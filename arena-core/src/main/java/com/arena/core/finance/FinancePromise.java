package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.*;
import java.math.BigDecimal;
@Entity @Table(name="finance_promise") @lombok.Getter @lombok.Setter
public class FinancePromise {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;
 @Column(length=16) private String sourceKind;
 private Long sourceId;
 @Column(precision=12,scale=2) private BigDecimal amount;
 @Column(precision=12,scale=2) private BigDecimal paidAtRecording;
 private LocalDate promisedOn;
 @Column(length=500) private String notes;
 private Long replaces;
 private String state="PENDING";
 private String recordedBy;
 private LocalDateTime recordedAt;
 @Version private Long version;
}
