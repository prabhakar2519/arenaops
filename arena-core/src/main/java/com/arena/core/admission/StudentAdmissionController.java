package com.arena.core.admission;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import jakarta.validation.Valid;
import java.util.*;
import java.time.*;
@RestController @RequestMapping("/api/academy/admissions") @lombok.RequiredArgsConstructor @io.swagger.v3.oas.annotations.tags.Tag(name="Student admissions") public class StudentAdmissionController    {
  private final StudentAdmissionService admissions;
  private final StudentDirectoryService directory;
  @io.swagger.v3.oas.annotations.Operation(summary="Read the filtered student directory",description="Academy managers only. Server-paginated identities, batches and membership states. Fee balances require financial authorization; phone searches never establish identity.")  @GetMapping("/directory") public Object directory(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="")String search,@RequestParam(defaultValue="")String status,@RequestParam(required=false)Long sportId,@RequestParam(required=false)Long batchId,@RequestParam(defaultValue="")String membership,@RequestParam(defaultValue="")String enrollment,@RequestParam(defaultValue="false")boolean outstanding,@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="20")int size)   {
    return directory.directory(jwt,search,status,sportId,batchId,membership,enrollment,outstanding,page,size);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Read actual student directory metrics",description="Academy managers only. Counts are tenant-scoped database aggregates, with new registrations since the requested date or current month start.")  @GetMapping("/metrics") public Object metrics(@AuthenticationPrincipal Jwt jwt,@RequestParam(required=false) @org.springframework.format.annotation.DateTimeFormat(iso=org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate since)   {
    return directory.metrics(jwt,since);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Search existing people for admission",description="Academy managers only. At least two search characters; returns at most twenty current-tenant common person records for explicit reuse.")  @GetMapping("/people") public Object people(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="")String search)   {
    return directory.people(jwt,search);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Suggest existing primary guardian details",description="Academy managers only. Matching phone suggests contact details for explicit confirmation; it never links or merges student identities. At most ten suggestions.")  @GetMapping("/guardians") public Object guardians(@AuthenticationPrincipal Jwt jwt,@RequestParam String phone)   {
    return directory.guardians(jwt,phone);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Read admission batch choices and capacity",description="Academy managers only. Current-tenant active batches with schedules, facilities, coaches and current counts. Capacity is revalidated transactionally by the existing assignment service.")  @GetMapping("/batches") public Object batches(@AuthenticationPrincipal Jwt jwt)   {
    return directory.batches(jwt);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Register a quick or complete student admission",description="Authorized student registration permission. Reuses common person/student, membership and batch services in one transaction. Explicit guardian consent and category validation apply. Idempotency-Key prevents duplicate students after network retry; a capacity failure rolls back the whole admission.")  @PostMapping public Object create(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody StudentAdmissionService.Admission request,@RequestHeader("Idempotency-Key")UUID key)   {
    return admissions.admit(jwt,request,key);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Update a student admission profile",description="Existing student update authorization and version checks apply. Validates birth date, category and guardian authorization, preserving permanent identities and existing training and financial history.")  @PutMapping("/{id}") public Object update(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@Valid @RequestBody StudentAdmissionService.Admission request)   {
    return admissions.update(jwt,id,request);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Read a student's existing training membership fees",description="Financial operators only. Scoped membership prices and actual recorded payments, without creating additional invoices. Migrated membership debt remains in Student Collections opening receivables. Returns at most one hundred memberships.")   @GetMapping("/{id}/training-fees") public Object fees(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id) {
    return directory.trainingFees(jwt,id);
  }
}
