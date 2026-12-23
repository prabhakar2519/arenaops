package com.arena.core.play;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="play_rate_rule")
public class PlayRateRule {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId; private Long sportId; private Long facilityId;
 private String name;
 private String weekdays;
 private java.time.LocalTime startsAt; private java.time.LocalTime endsAt;
 @Column(precision=12,scale=2) private java.math.BigDecimal hourlyRate;
 private boolean active=true;
}
