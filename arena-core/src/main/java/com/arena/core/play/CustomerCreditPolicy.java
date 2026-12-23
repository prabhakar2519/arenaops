package com.arena.core.play;
import jakarta.persistence.*;import jakarta.validation.constraints.*;import java.math.BigDecimal;
@Entity @Table(name="customer_credit_policy") @lombok.Getter @lombok.Setter
public class CustomerCreditPolicy {
 @Id private Long academyId;
 @NotNull @Pattern(regexp="ALLOW|WARN|APPROVAL|BLOCK") private String mode="ALLOW";
 @NotNull @DecimalMin("0") @Digits(integer=10,fraction=2) @Column(precision=12,scale=2) private BigDecimal creditLimit=BigDecimal.ZERO;
 @Version private Long version;
}
