package com.arena.core.play;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="play_policy")
public class PlayPolicy {
@Id private Long sportId;
 @Embedded @jakarta.validation.Valid private OperationalSettings settings=new OperationalSettings();
 private Long academyId;
 private int slotMinutes=30;
 private int graceMinutes=5;
 private String overtimeMode="NONE";
 private int blockMinutes=30;
 private java.time.LocalTime opensAt=java.time.LocalTime.of(6,0);
 private java.time.LocalTime closesAt=java.time.LocalTime.of(23,0);
 @Version private Long version;
}
