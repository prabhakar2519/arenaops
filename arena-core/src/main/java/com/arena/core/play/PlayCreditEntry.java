package com.arena.core.play;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="play_credit_entry")
public class PlayCreditEntry {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId; private Long membershipId; private Long sessionId;
 private String action; private int minutes;
 private java.time.LocalDateTime recordedAt;
 private String recordedBy;
}
