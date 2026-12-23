package com.arena.core.finance;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name="finance_authority",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","userId","kind"})) @lombok.Getter @lombok.Setter
public class FinanceAuthority {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long userId;
 @Column(length=24) private String kind;
 private boolean canExecute;private boolean canApprove;
 @Column(precision=12,scale=2) private BigDecimal transactionLimit;
 @Column(precision=12,scale=2) private BigDecimal dailyLimit;
 @Version private Long version;
}
