package com.arena.core.training;
import jakarta.persistence.*;import java.time.*;
@Entity @Table(name="training_holiday") @lombok.Getter @lombok.Setter
public class TrainingHoliday extends TrainingRecord {private Long academyId;private Long batchId;private Long sportId;private LocalDate startsOn;private LocalDate endsOn;@Column(length=500) private String reason;}
