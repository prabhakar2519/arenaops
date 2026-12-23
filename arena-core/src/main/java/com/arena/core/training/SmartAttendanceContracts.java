package com.arena.core.training;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
public final class SmartAttendanceContracts {
 private SmartAttendanceContracts(){}
 public record Settings(boolean manual,boolean academyQr,boolean studentQr,boolean nfc,boolean rfid,
 @Min(0) @Max(1440) int earlyMinutes,@Min(0) @Max(1440) int lateMinutes,@Min(0) @Max(1440) int cutoffMinutes,@Min(0) @Max(365) int graceDays,
 @NotNull @Pattern(regexp="ALLOW|BLOCK|WARN|REQUIRE_APPROVAL") String expiredPolicy,@NotNull @Pattern(regexp="ALLOW|BLOCK|WARN|REQUIRE_APPROVAL") String feesPolicy,Long version,
 @Pattern(regexp="AUTO|INDIVIDUAL|SMART") String verificationPolicy,@Pattern(regexp="SELF_SERVICE|RECEPTION|COACH") String stationMode,@Min(2) @Max(30) Integer stationResetSeconds,Boolean membershipNotifications){
 public Settings(boolean manual,boolean academyQr,boolean studentQr,boolean nfc,boolean rfid,int earlyMinutes,int lateMinutes,int cutoffMinutes,int graceDays,String expiredPolicy,String feesPolicy,Long version,String verificationPolicy,String stationMode,Integer stationResetSeconds){this(manual,academyQr,studentQr,nfc,rfid,earlyMinutes,lateMinutes,cutoffMinutes,graceDays,expiredPolicy,feesPolicy,version,verificationPolicy,stationMode,stationResetSeconds,null);}
 public Settings(boolean manual,boolean academyQr,boolean studentQr,boolean nfc,boolean rfid,int earlyMinutes,int lateMinutes,int cutoffMinutes,int graceDays,String expiredPolicy,String feesPolicy,Long version){this(manual,academyQr,studentQr,nfc,rfid,earlyMinutes,lateMinutes,cutoffMinutes,graceDays,expiredPolicy,feesPolicy,version,null,null,null);}
 }
 public record Verification(@NotNull @Pattern(regexp="AUTO|INDIVIDUAL|SMART") String policy,@NotNull @Pattern(regexp="SELF_SERVICE|RECEPTION|COACH") String stationMode,@Min(2) @Max(30) int resetSeconds){}
 public record Permissions(@NotNull @Size(max=12) Set<String> permissions){}
 /** Operational staff floor permissions. reset=true restores the role defaults and ignores permissions. */
 public record OperationsPermissions(@NotNull Long version,@NotNull @Size(max=20) Set<String> permissions,boolean reset){}
 public record StationScan(@NotBlank @Size(max=80) String deviceId,@NotBlank @Size(max=200) String credential,@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{16,100}") String requestId,@NotNull Instant detectedAt){@Override public String toString(){return "StationScan[redacted]";}}
 public record CredentialInput(@NotNull @Pattern(regexp="QR|NFC|UHF_RFID") String kind,@Size(max=200) String value,@Size(max=100) String label,Long replaceId){@Override public String toString(){return "CredentialInput[redacted]";}}
 public record CredentialState(@NotNull @Pattern(regexp="ACTIVATE|DEACTIVATE|REVOKE") String action){}
 public record DeviceInput(@NotBlank @Size(max=80) String identifier,@NotBlank @Size(max=100) String name,@NotNull @Pattern(regexp="NFC|UHF_RFID|QR") String type,@Size(max=100) String location,@NotNull @Pattern(regexp="ENTRY|EXIT|UNSPECIFIED") String direction,boolean active,boolean simulated,@Size(min=32,max=200) String secret){@Override public String toString(){return "DeviceInput[redacted]";}}
 public record DeviceEvent(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{8,100}") String eventId,@NotBlank @Size(max=80) String deviceId,@NotBlank @Pattern(regexp="NFC|UHF_RFID|QR") String credentialType,@NotBlank @Size(max=200) String credentialId,@NotBlank @Pattern(regexp="TAP|DETECTED|SCANNED") String eventType,@NotNull Instant detectedAt,@NotBlank @Pattern(regexp="ENTRY|EXIT|UNSPECIFIED") String direction,boolean simulated,Long sessionId){@Override public String toString(){return "DeviceEvent[redacted]";}}
 public record Scan(@NotBlank @Size(max=200) String credential,Long sessionId){@Override public String toString(){return "Scan[redacted]";}}
 public record PublicRequest(@NotBlank @Size(max=100) String token,@NotBlank @Size(max=200) String name,@NotBlank @Size(max=50) String contact,@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{16,100}") String requestId,@Size(max=200) String credential){public PublicRequest(String token,String name,String contact,String requestId){this(token,name,contact,requestId,null);}@Override public String toString(){return "PublicRequest[redacted]";}}
 public record Resolve(Long studentId,Long sessionId,boolean approve,@Size(max=500) String reason){}
 public record Mark(@NotNull Long studentId,@NotBlank @Pattern(regexp="PRESENT|ABSENT|LATE|UNMARKED") String status,@Size(max=500) String reason){}
 public record Confirmation(@NotNull @Size(max=1000) List<@jakarta.validation.Valid Mark> rows){}
 public record Result(Long arrivalId,String outcome,List<Long> eligibleSessions,String warning,Long attendanceId){}
 public record Eligibility(String result,String warning,String membershipStatus){public Eligibility(String result,String warning){this(result,warning,null);}}
 public record EligibilityReview(@NotNull @Pattern(regexp="APPROVE|ACKNOWLEDGE") String decision,@NotBlank @Size(max=500) String reason,@NotNull Long version){}
}
