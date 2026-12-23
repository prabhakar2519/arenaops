package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.LocalTime;
@Entity @Table(name="finance_settings") @lombok.Getter @lombok.Setter
public class FinanceSettings {
 @Id private Long academyId;
 // Operational currency is deliberately independent of the ArenaOps SaaS subscription.
 @Column(length=3) private String currency;
 private boolean legacyCurrencyConfirmed;
 private LocalTime businessDayCutoff=LocalTime.MIDNIGHT;
 @Column(length=16) private String closingMode="DAILY";
 private boolean blindCount;
 @Version private Long version;
}
