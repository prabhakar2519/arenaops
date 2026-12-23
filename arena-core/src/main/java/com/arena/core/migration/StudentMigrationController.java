package com.arena.core.migration;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.http.*;
import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import java.io.*;
@RestController @RequestMapping("/api/academy/migrations") @lombok.RequiredArgsConstructor @io.swagger.v3.oas.annotations.tags.Tag(name="Student Data Migration Centre") public class StudentMigrationController    {
  private final StudentMigrationService service;
  @io.swagger.v3.oas.annotations.Operation(summary="Upload an Excel or CSV migration source",description="Academy owner only. Bounded 8 MiB raw upload; at most 10,000 records and 80 columns. Persists staged source values only. Formulas, macros and unsafe workbook archives are rejected; no student records are created.")  @PostMapping(consumes=MediaType.APPLICATION_OCTET_STREAM_VALUE) public Object upload(@AuthenticationPrincipal Jwt jwt,@RequestParam String fileName,@RequestParam String sourceType,@RequestParam String sourceSystem,@RequestHeader("Idempotency-Key")UUID key,HttpServletRequest request)throws IOException   {
    return service.upload(jwt,request.getInputStream().readNBytes(StudentMigrationService.MAX_FILE+1),fileName,sourceType,sourceSystem,key);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="List migration jobs",description="Academy owner only. Tenant-isolated job history with durable progress and reconciliation; twenty jobs per page, without source file payloads.")  @GetMapping public Object list(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="0")int page)   {
    return service.list(jwt,page);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Read migration progress and mapping",description="Academy owner only. Durable status, counts, source schema, bounded sample and current configuration; original file bytes are never returned.")  @GetMapping("/{id}") public Object get(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id)   {
    return service.get(jwt,id);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Read staged migration rows",description="Academy owner only. Twenty-five rows per page with original and normalized values, approved decisions and errors; existing student values are exposed only within the same academy.")  @GetMapping("/{id}/rows") public Object rows(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="")String status)   {
    return service.rows(jwt,id,page,status);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Configure source fields and migration strategies",description="Academy owner only. Versioned field mappings, source sheet/header/encoding, explicit transformations, date format, dependency mappings and cutover. Insert-only and opening balances are defaults. Mapping never creates production records.")  @PutMapping("/{id}/configuration") public Object configure(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestBody StudentMigrationService.Configuration request)   {
    return service.configure(jwt,id,request);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Validate a migration without business writes",description="Academy owner only. Staged dry-run validates identities, guardian consent, dependencies, existing records, batch capacity, actual membership dates and decimal financial reconciliation. Errors remain attached to each row.")  @PostMapping("/{id}/validate") public Object validate(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id)   {
    return service.validate(jwt,id);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Review migration dependencies",description="Academy owner only. Source sport, batch and plan values and current-tenant candidates. Missing or ambiguous dependencies require explicit resolution using existing academy setup; incomplete records are never guessed or created automatically.")  @GetMapping("/{id}/dependencies") public Object dependencies(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id)   {
    return service.dependencies(jwt,id);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Resolve an individual staged student",description="Academy owner only. Explicit New, Link, selectively approved Update, Skip or Later decisions. Preserves immutable identity and nonempty existing values; every decision invalidates prior validation/approval.")  @PutMapping("/{id}/rows/{rowId}") public Object resolve(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@PathVariable Long rowId,@RequestBody StudentMigrationService.Resolution request)   {
    return service.resolve(jwt,id,rowId,request);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Approve asynchronous student migration",description="Academy owner only. Revalidates before approval, requires an exact reconciled opening balance and explicit partial-import choice. Returns durable queued status immediately; controlled background transactions reuse admission, enrollment and receivables services.")  @PostMapping("/{id}/approve") public Object approve(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestBody StudentMigrationService.Approval request)   {
    return service.approve(jwt,id,request);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Cancel remaining migration work",description="Academy owner only. Committed rows remain intact and auditable; pending work is stopped. Cancellation does not reverse completed students or financial entries.")  @PostMapping("/{id}/cancel") public Object cancel(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id)   {
    return service.cancel(jwt,id);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Prepare failed migration records for review and retry",description="Academy owner only. Retains successful identities and checkpoints; only failed rows become validation-required and need renewed approval before execution.")  @PostMapping("/{id}/retry") public Object retry(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id)   {
    return service.retry(jwt,id);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Download migration row outcomes",description="Academy owner only. CSV-safe unresolved and completed row statuses, result identities and validation errors; protects spreadsheet formula prefixes.")  @GetMapping(value="/{id}/report",produces="text/csv") public String report(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id)   {
    return service.report(jwt,id);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="List reusable mapping templates",description="Academy owner only. At most one hundred current-tenant approved field/date/dependency mapping templates; no cross-tenant templates or external student-data services.")  @GetMapping("/templates") public Object templates(@AuthenticationPrincipal Jwt jwt)   {
    return service.templates(jwt);
  }
  @io.swagger.v3.oas.annotations.Operation(summary="Save an approved migration mapping template",description="Academy owner only. Saves current mapping configuration for explicit reuse on later source files; student row values are not copied into templates.")  @PostMapping("/{id}/templates") public Object saveTemplate(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestParam String name)   {
    return service.saveTemplate(jwt,id,name);
  }
}
