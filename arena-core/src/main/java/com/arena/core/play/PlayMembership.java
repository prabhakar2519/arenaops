package com.arena.core.play;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="play_membership")
public class PlayMembership {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(length=3) private String currency;
 private Long academyId; private Long sportId; private String planName; private String customerName; private Long customerId;
 private String type; private Long trainingPlanId; private Long studentId; private Integer trainingSessionsPerWeek; private Integer trainingSessionMinutes;
 private java.time.LocalDate startsOn; private java.time.LocalDate endsOn;
 @Column(precision=12,scale=2) private java.math.BigDecimal price;
 @Column(precision=12,scale=2) private java.math.BigDecimal creditApplied=java.math.BigDecimal.ZERO;
 @Column(precision=12,scale=2) private java.math.BigDecimal billingAdjustment=java.math.BigDecimal.ZERO;
 public java.math.BigDecimal getPayablePrice(){return price.add(billingAdjustment==null?java.math.BigDecimal.ZERO:billingAdjustment);}
 private int purchasedMinutes; private int reservedMinutes; private int consumedMinutes;
 @Column(precision=12,scale=2) private java.math.BigDecimal legacyPrice;
 private String migrationReference;
 private java.time.LocalDate migrationCutover;
 private String trainingDeductionMode;
 private String trainingPlanKind;
 private Integer trainingDurationMonths;
 private Integer trainingSessionCredits;
 private String trainingBillingMode;
 private String trainingEligibilityScope;
 private String trainingLevel;
 @Column(length=2000) private String trainingEligibleBatches;
 @Column(precision=12,scale=2) private java.math.BigDecimal trainingBasePrice;
 @Column(precision=12,scale=2) private java.math.BigDecimal trainingAdmissionFee;
 @Column(precision=5,scale=2) private java.math.BigDecimal trainingActivationPercent;
 private java.time.LocalDate trainingBillingAnchor;
 private Integer trainingCycleIndex;
 private Long renewalOf;
 private java.time.LocalDateTime trainingActivatedAt;
 private String activationOverrideBy;
 @Column(length=500) private String activationOverrideReason;
 private java.time.LocalDateTime activationOverrideAt;
 private String status="ACTIVE"; private String requestKey;
 @Column(length=64) private String fingerprint;
 @Version private Long version;
}
