package com.arena.core.play;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="play_series")
public class PlaySeries {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId; private Long sportId; private Long facilityId; private Long membershipId;
 private String customerName; private String weekdays;
 private java.time.LocalDate startsOn; private java.time.LocalDate endsOn;
 private java.time.LocalTime startsAt; private java.time.LocalTime endsAt;
 private String allocation;
 private String requestKey;
 @Column(length=64) private String fingerprint;
}
