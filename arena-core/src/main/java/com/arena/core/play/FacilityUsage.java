package com.arena.core.play;
import jakarta.persistence.*;import java.time.*;import java.math.BigDecimal;
@Entity @Table(name="facility_usage") @lombok.Getter @lombok.Setter
public class FacilityUsage {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long sessionId;private Long facilityId;
 private LocalDateTime startedAt;private LocalDateTime endedAt;
 @Column(columnDefinition="text") private String pricingSnapshot;
 @Column(precision=12,scale=2) private BigDecimal charges;
 private String recordedBy;private long pausedSeconds;
}
