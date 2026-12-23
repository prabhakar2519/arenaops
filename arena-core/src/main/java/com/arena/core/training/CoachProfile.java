package com.arena.core.training;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="coach_profile")
public class CoachProfile {
 @Id private Long staffId; private Long academyId;
 @Version private Long version;
 private int experienceYears;
 @Column(length=2000) private String qualifications;
 @Column(length=2000) private String expertise;
 private boolean active;
}
