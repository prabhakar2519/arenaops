package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.*;
import java.math.BigDecimal;
@Entity @Table(name="finance_cash_closing") @lombok.Getter @lombok.Setter
public class FinanceCashClosing {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;
 @Column(length=80) private String custody;
 @Column(length=3) private String currency;
 private LocalDate businessDate;
 private LocalDateTime periodFrom;private LocalDateTime periodTo;
 @Column(precision=12,scale=2) private BigDecimal opening;
 @Column(precision=12,scale=2) private BigDecimal collections;
 @Column(precision=12,scale=2) private BigDecimal refunds;
 @Column(precision=12,scale=2) private BigDecimal inflow;
 @Column(precision=12,scale=2) private BigDecimal outflow;
 @Column(precision=12,scale=2) private BigDecimal expected;
 @Column(precision=12,scale=2) private BigDecimal counted;
 @Column(precision=12,scale=2) private BigDecimal discrepancy;
 @Column(length=500) private String explanation;
 @Column(columnDefinition="text") private String denominations;
 private Long lastPaymentId;private Long submittedBy;private LocalDateTime submittedAt;
 private String state="FINAL";
 private Long replaces;
 private String reviewedBy;private LocalDateTime reviewedAt;
 @Column(length=500) private String reviewReason;
 private String reopenedBy;
 @Column(length=500) private String reopenReason;
 private LocalDateTime reopenedAt;
 @Version private Long version;
}
