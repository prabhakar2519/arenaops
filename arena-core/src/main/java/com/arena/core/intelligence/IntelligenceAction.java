package com.arena.core.intelligence;
import jakarta.persistence.*;import java.time.*;
/** Tenant-scoped rule evidence and workflow state, never a duplicate attendance/membership record. */
@Entity @Table(name="intelligence_action",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","dedupKey"})) @lombok.Getter @lombok.Setter
public class IntelligenceAction {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;@Column(length=255) private String dedupKey;
 private String category;private String ruleType;private String severity;private String sourceType;private Long sourceId;private Long batchId;private Long studentId;
 @org.hibernate.annotations.OptimisticLock(excluded=true) @Column(length=2000) private String evidence;@org.hibernate.annotations.OptimisticLock(excluded=true) @Column(length=500) private String recommendation;
 private String status="OPEN";private Long responsibleStaffId;private String responsibleRole="OPERATIONS";
 @Column(length=1000) private String outcome;private LocalDate nextFollowUp;private LocalDateTime snoozedUntil;
 private LocalDateTime detectedAt;@org.hibernate.annotations.OptimisticLock(excluded=true) private LocalDateTime lastSeenAt;private LocalDateTime resolvedAt;private LocalDateTime updatedAt;private int reopenCount;private int escalationLevel;
 @org.hibernate.annotations.OptimisticLock(excluded=true) private boolean sourceActive=true;
 private boolean investigationRequired;
 @Version private Long version;
}
