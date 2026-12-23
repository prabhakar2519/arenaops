package com.arena.core.training;
import jakarta.persistence.*;
@Entity @Table(name="attendance_settings") @lombok.Getter @lombok.Setter
public class AttendanceSettings {
 @Id private Long academyId;
 private int generationDays=60;
 private int lateStartMinutes=10;
 private int completionReminderMinutes=15;
 private boolean capacityOverride=false;
 private boolean additionalBatches=false;
 private boolean waitingListNotices=true;
 private int compensationExtensionDays=0;

  private boolean membershipNotifications = true;
  private boolean manual = true;
  private boolean academyQr = false;
  private boolean studentQr = true;
  private boolean nfc = false;
  private boolean rfid = false;
  private int earlyMinutes = 30;
  private int lateMinutes = 10;
  private int cutoffMinutes = 30;
  private int graceDays = 0;
  @Column(length=255) private String expiredPolicy = "WARN";
  @Column(length=255) private String feesPolicy = "WARN";
 @com.fasterxml.jackson.annotation.JsonIgnore @Column(length=255) private String qrToken;
 @Column(length=16) private String verificationPolicy="SMART";
 @Column(length=24) private String stationMode="SELF_SERVICE";
 private int stationResetSeconds=4;
 @Version private Long version;
}
