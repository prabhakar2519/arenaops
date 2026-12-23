package com.arena.core.play;
@org.springframework.stereotype.Component @lombok.RequiredArgsConstructor
public class OperationalScheduler {
 private final FacilityOperations operations;
 @org.springframework.scheduling.annotation.Scheduled(fixedDelayString="${arena.play.operational-scan-ms:30000}")
 public void scan(){operations.scan();}
}
