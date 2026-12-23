package com.arena.core.training;

import static com.arena.core.training.TrainingOperationsContracts.*;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/academy")
@RequiredArgsConstructor
public class TrainingOperationsController {
  private final TrainingOperationsService service;

  @io.swagger.v3.oas.annotations.Operation(summary = "Enroll a student in a training batch", description = "Owner or Manager only. Student and batch must belong to the current academy, the student must be active and registered for the batch sport, and active batch capacity and duplicate-enrollment rules are enforced.")
  @PostMapping("/enrollments")
  @ResponseStatus(HttpStatus.CREATED)
  public EnrollmentView enroll(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Enroll request) {
    return service.enroll(jwt, request);
  }

  @io.swagger.v3.oas.annotations.Operation(summary = "List a batch's enrollment history", description = "Owner or Manager only. Batch identifiers are scoped to the authenticated academy.")
  @GetMapping("/batches/{batchId}/enrollments")
  public List<EnrollmentView> batchEnrollments(@AuthenticationPrincipal Jwt jwt, @PathVariable Long batchId) {
    return service.batchEnrollments(jwt, batchId);
  }

  @io.swagger.v3.oas.annotations.Operation(summary = "List a student's enrollment history", description = "Owner or Manager only. Student and batch details are scoped to the authenticated academy.")
  @GetMapping("/students/{studentId}/enrollments")
  public List<EnrollmentView> studentEnrollments(@AuthenticationPrincipal Jwt jwt, @PathVariable Long studentId) {
    return service.studentEnrollments(jwt, studentId);
  }

  @io.swagger.v3.oas.annotations.Operation(summary = "End a student enrollment", description = "Owner or Manager only. The enrollment is retained as history and cannot be ended before its start date.")
  @PostMapping("/enrollments/{id}/end")
  public EnrollmentView endEnrollment(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @RequestBody(required = false) EndEnrollment request) {
    return service.endEnrollment(jwt, id, request);
  }

  @io.swagger.v3.oas.annotations.Operation(summary = "Resolve a scheduled training occurrence", description = "Owner or Manager, or an instructor assigned to the selected batch. An occurrence is resolved from the active recurring schedule and is idempotent for a batch, date, and start time.")
  @PostMapping("/training-sessions")
  public SessionView resolveSession(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ResolveSession request) {
    return service.resolveSession(jwt, request);
  }

  @io.swagger.v3.oas.annotations.Operation(summary = "List scheduled training occurrences", description = "Owner or Manager can list the academy's occurrences; an Instructor sees only assigned batches. Omit date to use the current date.")
  @GetMapping("/training-sessions")
  public List<SessionView> sessions(@AuthenticationPrincipal Jwt jwt,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
    return service.sessions(jwt, date);
  }
  @org.springframework.beans.factory.annotation.Autowired private TrainingService configuration;
  @GetMapping("/training/workspace") @io.swagger.v3.oas.annotations.Operation(summary="Read academy training operations",description="Management only; academy-local dates, bounded 32-day range, actual execution and independent attendance with capacity reservations.")
  public Object workspace(@AuthenticationPrincipal Jwt jwt,@RequestParam(required=false) LocalDate date,@RequestParam(required=false) LocalDate to){return service.workspace(jwt,date,to);}
  @PostMapping("/training/batches") @io.swagger.v3.oas.annotations.Operation(summary="Create a fully configured recurring training batch",description="Requires MANAGE_BATCHES. Atomic batch, schedules, coaches and common facility reservations; rollback on any validation failure.")
  public Object configured(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody TrainingWorkspaceContracts.Create r){return configuration.createConfigured(jwt,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Assign a reviewed group of existing students",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PostMapping("/batches/{id}/assign-students") public Object assign(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Bulk r){return service.bulkAssign(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Read or request the training waiting list",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @GetMapping("/batches/{id}/waitlist") public Object waitlist(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return service.waitlist(jwt,id);}
 @io.swagger.v3.oas.annotations.Operation(summary="Read or request the training waiting list",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PostMapping("/batches/{id}/waitlist") public Object waitlist(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Wait r){return service.waitlist(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Approve admission or withdraw a waiting list request",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PostMapping("/training/waitlist/{id}/{action}") public Object waitAction(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@PathVariable String action,@Valid @RequestBody(required=false) TrainingWorkspaceContracts.Admit r){return service.waitAction(jwt,id,action,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Find compatible batches with available capacity",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @GetMapping("/batches/{id}/alternatives") public Object alternatives(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestParam Long studentId){return service.alternatives(jwt,id,studentId);}
 @io.swagger.v3.oas.annotations.Operation(summary="Replace a single training occurrence coaching team and facilities",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PutMapping("/training-sessions/{id}/assignments") public Object change(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Change r){return service.changeOccurrence(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Cancel one training occurrence and release its facility allocations",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PostMapping("/training-sessions/{id}/cancel") public Object cancel(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Reason r){return service.cancelOccurrence(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Resolve unconfirmed actual training execution",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PostMapping("/training-sessions/{id}/resolve-execution") public Object retrospective(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Retrospective r){return service.retrospective(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Transfer a student temporarily or to one selected occurrence",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @PostMapping("/training/enrollments/{id}/temporary-transfer") public Object temporary(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Temporary r){return service.temporaryTransfer(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Read batch and session operational audit history",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
  @GetMapping("/batches/{id}/history") public Object history(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id){return service.history(jwt,id);}

 @io.swagger.v3.oas.annotations.Operation(summary="Read or configure academy training automation",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @GetMapping("/training/automation") public Object automation(@AuthenticationPrincipal Jwt jwt){return service.automation(jwt,null);}
 @io.swagger.v3.oas.annotations.Operation(summary="Read or configure academy training automation",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PutMapping("/training/automation") public Object automation(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody TrainingWorkspaceContracts.Automation r){return service.automation(jwt,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Preview training-only holiday impact",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/training/holidays/preview") public Object holidayPreview(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody TrainingWorkspaceContracts.Holiday r){return service.holiday(jwt,r,false);}
 @io.swagger.v3.oas.annotations.Operation(summary="Declare a training-only holiday",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/training/holidays") public Object holiday(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody TrainingWorkspaceContracts.Holiday r){return service.holiday(jwt,r,true);}
 @io.swagger.v3.oas.annotations.Operation(summary="Schedule one linked replacement for a cancelled occurrence",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/training-sessions/{id}/makeup") public Object makeup(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Makeup r){return service.makeup(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Approve an explicit training membership extension",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/training-sessions/{id}/compensation") public Object compensation(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Compensation r){return service.compensate(jwt,id,r);}

 @io.swagger.v3.oas.annotations.Operation(summary="Preview effective-dated batch configuration changes",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/training/batches/{id}/preview") public Object preview(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Effective r){return configuration.previewConfiguration(jwt,id,r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Apply effective-dated batch configuration atomically",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PutMapping("/training/batches/{id}") public Object configure(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Effective r){return configuration.reconfigure(jwt,id,r);}

 @io.swagger.v3.oas.annotations.Operation(summary="Approve exceptional admission within hard safety limits",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/batches/{id}/capacity-override") public Object capacityOverride(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody TrainingWorkspaceContracts.Override r){return service.overrideCapacity(jwt,id,r);}

 @io.swagger.v3.oas.annotations.Operation(summary="Read a batch attendance register",description="Owner or Manager only. Read-only and academy-scoped: lists existing occurrences in a bounded local date range (at most 93 days) with expected students, factual attendance evidence and confirmation state. Occurrences are never generated by this read.")
 @GetMapping("/batches/{id}/attendance-register") public Object attendanceRegister(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestParam @org.springframework.format.annotation.DateTimeFormat(iso=org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate from,@RequestParam @org.springframework.format.annotation.DateTimeFormat(iso=org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate to){return attendanceRegisters.batchRegister(jwt,id,from,to);}
 @org.springframework.beans.factory.annotation.Autowired private AttendanceService attendanceRegisters;
 @io.swagger.v3.oas.annotations.Operation(summary="Read a paginated batch enrollment roster",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @GetMapping("/batches/{id}/roster") public Object roster(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size){return service.roster(jwt,id,page,size);}

 @io.swagger.v3.oas.annotations.Operation(summary="Block a facility for maintenance in the shared reservation ledger",description="Authenticated current-academy operation. Backend checks the applicable training permission and assigned scope. Owner-only policies protect automation, capacity overrides and compensation; shared transactional validations preserve identity, attendance, memberships and facility reservations.")
 @PostMapping("/training/facility-blocks") public Object block(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody TrainingWorkspaceContracts.Block r){return service.block(jwt,r);}

}
