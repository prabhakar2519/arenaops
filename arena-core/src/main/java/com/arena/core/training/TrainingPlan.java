package com.arena.core.training;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="training_plan")
public class TrainingPlan {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Version private Long version;
 private Long academyId; private Long sportId; private String name;
 @Column(precision=12,scale=2) private java.math.BigDecimal price;
 private String deductionMode;
 private String planKind;
 private Integer durationMonths;
 private Integer sessionCredits;
 private String billingMode;
 private String eligibilityScope;
 private String trainingLevel;
 @Column(length=2000) private String eligibleBatches;
 @Column(precision=12,scale=2) private java.math.BigDecimal admissionFee;
 @Column(precision=5,scale=2) private java.math.BigDecimal activationPercent;
 @Transient public java.util.Set<Long> getEligibleBatchIds(){return TrainingMembershipRules.batchIds(eligibleBatches);}
 private int validityDays; private Integer sessionsPerWeek; private Integer sessionMinutes;
 @Column(length=2000) private String description; private boolean active;
}
