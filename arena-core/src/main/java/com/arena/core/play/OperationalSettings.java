package com.arena.core.play;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
/** Sport-level operational policy; defaults preserve existing reservations and payments. */
@Embeddable @lombok.Getter @lombok.Setter
public class OperationalSettings {
 @Min(0) @Max(1440) private int upcomingMinutes=60;
 @Min(1) @Max(1440) private int reminderMinutes=15;
 @Min(1) @Max(1440) private int urgentMinutes=5;
 @Min(0) @Max(1440) private int arrivalGraceMinutes=15;
 @NotNull @Pattern(regexp="MANUAL|AUTO|RETAIN") private String noShowMode="MANUAL";
 @NotNull @Pattern(regexp="FLEXIBLE|STRICT") private String timingPolicy="FLEXIBLE";
 private boolean notifyStaff=true;
 @NotNull @Pattern(regexp="REMAINING|FULL") private String lateArrivalMode="REMAINING";
 @Min(0) @Max(525600) private int cancellationNoticeMinutes=1440;
 @NotNull @DecimalMin("0") @DecimalMax("100") @Column(precision=5,scale=2) private BigDecimal refundBeforePercent=BigDecimal.ZERO;
 @NotNull @DecimalMin("0") @DecimalMax("100") @Column(precision=5,scale=2) private BigDecimal refundAfterPercent=BigDecimal.ZERO;
 @NotNull @DecimalMin("0") @DecimalMax("100") @Column(precision=5,scale=2) private BigDecimal noShowRefundPercent=BigDecimal.ZERO;
 private boolean reschedulingAllowed=true;
 @NotNull @Pattern(regexp="NONE|PARTIAL|FULL") private String advanceMode="NONE";
 @NotNull @Pattern(regexp="FIXED|PERCENT") private String advanceType="PERCENT";
 @NotNull @DecimalMin("0") @Digits(integer=10,fraction=2) @Column(precision=12,scale=2) private BigDecimal advanceValue=BigDecimal.ZERO;
 @Min(1) @Max(1440) private int paymentHoldMinutes=15;
 private boolean partialSettlementAllowed=true;
 private boolean transfersAllowed=true;
}
