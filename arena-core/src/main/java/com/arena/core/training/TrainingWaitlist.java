package com.arena.core.training;
import jakarta.persistence.*;
@Entity @Table(name="training_waitlist") @lombok.Getter @lombok.Setter
public class TrainingWaitlist extends TrainingRecord {
 private Long academyId; private Long batchId; private Long studentId;
 @Column(length=16) private String status="WAITING";
 @Column(length=500) private String notes;
}
