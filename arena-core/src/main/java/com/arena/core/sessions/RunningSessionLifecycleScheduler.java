package com.arena.core.sessions;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RunningSessionLifecycleScheduler {
  private final RunningSessionService sessions;

  @Scheduled(fixedDelayString = "${arena.sessions.long-running-scan-ms:15000}")
  public void cancelUnapprovedLongRunningSessions() {
    sessions.expireLongRunningSessions();
  }
}
