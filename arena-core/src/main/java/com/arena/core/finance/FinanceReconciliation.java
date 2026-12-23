package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.math.BigDecimal;
@Entity @Table(name="finance_reconciliation",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","paymentId"})) @lombok.Getter @lombok.Setter
public class FinanceReconciliation {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long paymentId;
 @Column(length=24) private String provider;
 @Column(length=120) private String externalReference;
 @Column(precision=12,scale=2) private BigDecimal externalAmount;
 @Column(precision=12,scale=2) private BigDecimal difference;
 @Column(length=24) private String state;
 @Column(length=500) private String evidence;
 private Long reviewedBy;private LocalDateTime reviewedAt;private boolean ownerSelfVerified;
 @Version private Long version;
}
