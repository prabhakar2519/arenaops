package com.arena.core.training;
import jakarta.persistence.*;
@Entity @Table(name="attendance_device") @lombok.Getter @lombok.Setter
public class AttendanceDevice {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  private Long academyId;
  @Column(length=255) private String identifier;
  @Column(length=255) private String name;
  @Column(length=255) private String type;
  @Column(length=255) private String location;
  @Column(length=255) private String direction = "UNSPECIFIED";
  private boolean active = true;
  private boolean simulated = true;
 @com.fasterxml.jackson.annotation.JsonIgnore @Column(length=255) private String secretHash;
  private java.time.Instant lastCommunication;
}
