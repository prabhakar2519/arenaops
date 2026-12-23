import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { catchError, throwError } from 'rxjs';

export interface ApiError {
  status: number;
  errorCode: string;
  reasonCode?: string;
  description: string;
  correlationId?: string;
  fieldErrors?: Record<string, string>;
}

let scrollPending = false;

export function scrollToTopOnError(): void {
  if (typeof window === 'undefined' || scrollPending) return;
  scrollPending = true;
  window.requestAnimationFrame(() => {
    scrollPending = false;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  });
}

const descriptions: Record<string, string> = {
 FINANCE_CURRENCY_REQUIRED:'Configure the business currency and verify the original currency of the selected historical records before continuing.',
 FINANCE_REFERENCE_REQUIRED:'Enter the actual external transaction reference for this digital payment.',
 FINANCE_OVERPAYMENT:'The payment exceeds the remaining amount of the selected obligations. Reduce the amount or explicitly record an authorized advance.',
 FINANCE_FAMILY_REQUIRED:'Select obligations for one billing recipient or an explicitly linked family account.',
 FINANCE_REFUND_LIMIT:'This amount exceeds the original payment remaining on this charge after earlier refunds or reversals.',
 FINANCE_SELF_APPROVAL:'Another authorized person must approve this financial request.',
 FINANCE_DUPLICATE_REFERENCE:'This external transaction reference is already linked to another payment. Review the existing reconciliation.',
 FINANCE_ALREADY_CLOSED:'This custody period already has a finalized cash closing. An owner must reopen it for an audited recount.',
 FINANCE_CASH_DISCREPANCY:'Enter an explanation for the cash shortage or surplus before submitting the closing.',

 PUBLIC_BOOKING_INVALID_MOBILE:'Enter a valid mobile number with its country code, for example +919876543210.',
 PUBLIC_BOOKING_INVALID_TIME:'Choose a valid local date and time in the club timezone.',
 PUBLIC_BOOKING_TIME_INCREMENT:'Choose a start time at :00, :15, :30 or :45, with no seconds.',
 PUBLIC_BOOKING_WINDOW:'Choose a start time at least 15 minutes and no more than 30 days from now.',
 PUBLIC_BOOKING_OUTSIDE_HOURS:'The entire reservation must fit within the club opening hours.',
 PUBLIC_BOOKING_DURATION:'Choose one of the booking durations offered by this club.',
 PUBLIC_BOOKING_DISABLED:'This club is not accepting reservation requests right now.',
 PUBLIC_BOOKING_INVALID_DETAILS:'Check the required booking details and use a local date and time without a timezone suffix.',
 PUBLIC_BOOKING_FACILITY_UNAVAILABLE:'That facility is unavailable for booking. Refresh and choose an available facility.',
 PUBLIC_BOOKING_CONFLICT:'That facility is already booked for the selected time. Choose another time or facility.',
 PUBLIC_SLUG_INVALID:'Choose a 3–40 character address using letters, numbers and single hyphens. System addresses are reserved.',
 PUBLIC_SLUG_UNAVAILABLE:'This website address is already assigned to another club. Choose a different address.',
 PUBLIC_SLUG_CHANGE_NOT_ALLOWED:'Acknowledge the address change and wait until the seven-day change limit ends.',
 PUBLIC_SITE_NOT_PUBLISHED:'Publish the club website in Public Website settings before showing a QR code. Quick Start remains available.',
 QR_CHECKIN_UNAVAILABLE:'This QR code or check-in is unavailable or expired. Ask staff for a new QR.',
 TOO_MANY_REQUESTS:'Too many check-in attempts. Please wait before trying again.',
 SESSION_QUOTE_STALE:'This stop quote expired or the session changed. Refresh quote before confirming again.',
 FACILITY_INVALID_REQUEST:'Review the highlighted facility fields.',
 FACILITY_VERSION_CONFLICT:'A facility was changed by another user. Review latest changes; your draft is preserved.',
 FACILITY_CAPABILITY_DISABLED:'Enable Play & Facility Access on the active sport before configuring facilities.',
 FACILITY_UNSUPPORTED:'This sport or facility type is not supported.',
 FACILITY_NOT_FOUND:'The facility or registered sport was not found.',
 FACILITY_IDEMPOTENCY_CONFLICT:'The operation key has a different payload. Reconcile the original operation before generating again.',
 FACILITY_COMMITMENT_EXISTS:'Ongoing or future commitments prevent this change.',
 FACILITY_NOT_ELIGIBLE:'The facility is inactive or pricing is incomplete.',
 FACILITY_CONCURRENCY_FAILURE:'Concurrent changes prevented this operation. Review current data and retry.',

  SINGLE_SPORT_LIMIT_EXCEEDED: 'Your club allows only one active sport. Deactivate your current sport before activating another.',
  SPORT_SESSION_ACTIVE: 'Running or paused facility sessions prevent this change. Stop these sessions before deactivating the sport or disabling facility access.',
  SPORT_RESERVATION_EXISTS: 'Reserved facility sessions prevent this change. Review and resolve these reservations before deactivating the sport or disabling facility access.',
  TRAINING_SPORT_DUPLICATE: 'This sport or activity is already registered. Reactivate its existing registration.',
  TRAINING_DEPENDENCY_EXISTS: 'This record is still used by a draft or active batch or coach assignment.',
  TRAINING_COACH_INVALID: 'Select active coaches from this academy who are assigned to the batch sport.',
  TRAINING_ACTIVATION_INCOMPLETE: 'An active batch requires at least one coach and one valid schedule.',
  TRAINING_SCHEDULE_INVALID: 'Schedule times and effective dates must be valid and within the batch dates.',
  TRAINING_SCHEDULE_CONFLICT: 'This schedule overlaps another entry or an active batch for an assigned coach.',
  TRAINING_ADDITIONAL_BATCH_DISABLED: 'This student already has an active batch for this sport. Transfer the existing assignment, or ask the owner to enable additional batches in Training & Batches Settings.',
  TRAINING_MEMBERSHIP_EXISTS: 'This person already belongs to this academy. Edit the existing membership.',
  STAFF_INVITATION_FAILED_SAVED: 'Staff membership was saved, but the invitation was not sent. Retry the invitation from Staff.',
  INVALID_LOGO: 'Upload a valid PNG, JPEG or WebP image (up to 4096 pixels per side and 4 megapixels).',
  LOGO_TOO_LARGE: 'The logo must be at most 2 MB, including its normalized image.',
  INVALID_REQUEST: 'The request is invalid.',
  VALIDATION_FAILED: 'The request contains invalid fields.',
  AUTHENTICATION_REQUIRED: 'Please sign in to continue.',
  AUTHENTICATION_FAILED: 'Your sign-in session is invalid or expired. Please sign in again.',
  ACCESS_DENIED: 'You do not have permission to perform this operation.',
  USER_DISABLED: 'Your user account is disabled. Please contact your administrator.',
  CUSTOMER_ACCESS_BLOCKED: 'Your ArenaOps account does not currently have access. Please contact your administrator.',
  SUBSCRIPTION_EXPIRED: 'Your ArenaOps subscription has expired. Please contact your administrator.',
  SUBSCRIPTION_ACCESS_BLOCKED: 'Your ArenaOps subscription is no longer active. Please contact your administrator.',
  PAYMENT_REQUIRED: 'Your trial has ended. Please contact your administrator to continue.',
  CUSTOMER_NOT_FOUND: 'Customer with the supplied identifier was not found.',
  CUSTOMER_ALREADY_EXISTS: 'A customer already exists with this email.',
  DUPLICATE_USERNAME: 'This username is already in use. Choose another username.',
  DUPLICATE_EMAIL: 'An account already uses this email address. Enter a different email.',
  STAFF_REGISTRATION_UNCERTAIN: 'Registration status could not be confirmed. Retry this request before adding another staff member.',
  USER_ALREADY_EXISTS: 'An account already exists with these details.',
  INVITATION_NOT_FOUND: 'No invitation was found.',
  INVITATION_INVALID: 'The activation code is invalid.',
  INVITATION_EXPIRED: 'This invitation has expired. Please request a new invitation.',
  INVITATION_ALREADY_CONSUMED: 'This invitation has already been used.',
  INVITATION_REVOKED: 'This invitation has been revoked. Please request a new invitation.',
  INVITATION_EMAIL_MISMATCH: 'Registration email must match the invited email.',
  INVITATION_NOT_READY: 'This invitation is not available for registration.',
  SUBSCRIPTION_NOT_FOUND: 'No subscription was found for this customer.',
  SUBSCRIPTION_CANCELLED: 'Cancelled customers must be reactivated before recording payment.',
  GRACE_PERIOD_ALREADY_ACTIVE: 'Customer already has an active grace period.',
  GRACE_PERIOD_NOT_ALLOWED: 'Grace period can only be granted when payment is due.',
  INVALID_GRACE_END: 'Grace period end must be in the future.',
  INVALID_STATE: 'This operation is not allowed in the current state.',
  RESOURCE_NOT_FOUND: 'The requested resource was not found.',
  PRICING_RULE_OVERLAP: "This pricing rule overlaps an existing rule for the same facility and weekdays. Change its days or time range, or edit the existing rule.",
  MEMBERSHIP_PLAN_INVALID: "Review the plan duration, session credits, billing cycle and eligibility selection.",
  MEMBERSHIP_BATCH_NOT_ELIGIBLE: "This membership does not cover the selected sport, training level or batch. Choose an eligible membership or batch.",
  MEMBERSHIP_PERIOD_OVERLAP: "This student already has this plan for part of the selected period. Review the existing membership or choose the next renewal period.",
  MEMBERSHIP_RENEWAL_EXISTS: "A renewal has already been prepared for this membership. Review and pay that renewal instead of creating another.",
  TRAINING_BATCH_CODE_EXISTS: "This batch code is already in use. Choose a different code or edit the existing batch.",
  STUDENT_CODE_EXISTS: "This student code is already in use. Open the existing student profile or choose a different code.",
  RECORD_CHANGED: "This record was changed by another user. Reload the latest version, review your changes and save again.",
  CONCURRENT_UPDATE: "Another operation is updating this record. Wait a moment, reload it and try again.",
  RECORD_SAVE_REJECTED: "This record could not be saved. Review duplicate values and linked records. If the problem continues, share the error reference with support.",
  REQUEST_ALREADY_USED: "This submission was already used with different details. Review the previous result before submitting a new request.",
  IDENTITY_MATCH_AMBIGUOUS: "More than one sign-in account matches this username. Contact an administrator to resolve the duplicate accounts.",
  MEMBERSHIP_CREDITS_INSUFFICIENT: "This membership does not have enough unused minutes for the selected duration. Reduce the duration or add membership credit.",
  FACILITY_TIME_UNAVAILABLE: "This facility is occupied or reserved during the selected time. Choose another time or facility.",
  PRICE_CHANGED: "The price has changed since it was displayed. Refresh the price preview and review the new amount before confirming.",
  REFUND_QUOTE_CHANGED: "The refundable amount has changed. Refresh the cancellation preview and review the refund before confirming.",
  RESERVATION_CHANGED: "This reservation has changed or is no longer awaiting arrival. Reload the booking before recording arrival.",
  CHECKIN_ALREADY_HANDLED: "This check-in request has already been processed. Refresh the arrival list to see its current status.",
  CHECKIN_ALREADY_PENDING: "A check-in request is already waiting for this facility. Ask reception to process it before submitting another.",
  DISCOUNT_ALREADY_REQUESTED: "This session already has a pending or approved discount. Review the existing discount before requesting another.",
  DISCOUNT_REVIEW_CHANGED: "This discount request is no longer pending or no longer matches the session. Refresh the approval inbox.",
  DISCOUNT_SELF_APPROVAL: "You cannot approve or reject your own discount request. Ask another authorized approver to review it.",
  DISCOUNT_BALANCE_CHANGED: "Payments have changed the outstanding balance. Review the current session balance before approving this discount.",
  BILLING_ORDER_PENDING: "A subscription payment order is already pending. Complete or review that order before starting another.",
  TRAINING_ALREADY_ASSIGNED: "This student is already assigned to this batch. Review the existing assignment instead of assigning again.",
  TRAINING_BATCH_FULL: "This batch has no available seats for the selected dates. Choose another batch or add the student to its waiting list.",
  TRAINING_TRANSFER_OVERLAP: "This assignment already has a transfer covering part of the selected dates. Review the existing transfer or choose different dates.",
  TRAINING_MAKEUP_EXISTS: "A makeup or replacement session already exists for this session or start time. Review it before creating another.",
  TRAINING_COMPENSATION_EXISTS: "This membership has already received compensation for this session. Review the existing compensation record.",
  TRAINING_SAFETY_CAPACITY: "This admission would exceed the batch or facility safety capacity, or a required facility capacity is missing. Review the safety limits before admitting another student.",
  FACILITY_INACTIVE: "An assigned facility is unavailable or inactive. Select an active facility before continuing.",
  TRAINING_CAPACITY_BELOW_ENROLLMENT: "The proposed capacity is below the number of assigned students. Increase capacity or transfer students before saving.",
  FACILITY_CODE_EXISTS: "This facility code is already in use. Choose a different code or edit the existing facility.",
  INVITATION_ALREADY_SENT: "An invitation is already active for this staff member. Use the existing invitation or wait until it expires before sending another.",
  CREDENTIAL_ALREADY_REGISTERED: "This attendance credential is already registered. Use a different credential or review the existing registration.",
  CREDENTIAL_ALREADY_ACTIVE: "This student already has an active credential of this type. Replace or deactivate it before activating another.",
  DEVICE_IDENTIFIER_EXISTS: "This device identifier is already registered. Edit the existing device or choose a different identifier.",
  STUDENT_CUSTOMER_EXISTS: "This customer already has a student profile in this academy. Open the existing student profile instead of creating another.",
  MIGRATION_REVIEW_CHANGED: "This import has changed or is no longer ready for approval. Reload the import review and resolve any remaining issues.",
  TRAINING_PLAN_CHANGED: "This training plan has changed, or its sport does not match the saved plan. Reload the plan and review its sport before saving.",
  MEMBERSHIP_ASSIGNMENT_MISMATCH: "This membership is already linked to another training plan or student. Review that membership and select the correct one.",
  CONFLICT: "This action could not be completed because the record is no longer available in its expected state. Reload it and review the latest details before trying again.",
  EMAIL_DISABLED: 'Invitation email was not sent because email delivery is currently disabled.',
  EMAIL_DELIVERY_FAILED: 'The invitation email could not be sent. Please retry the invitation.',
  IDENTITY_PROVIDER_UNAVAILABLE: 'Sign-in services are temporarily unavailable. Please try again shortly.',
  IDENTITY_CREATION_FAILED: 'Your account could not be created in the sign-in service. Please try again.',
  SERVICE_UNAVAILABLE: 'ArenaOps is temporarily unavailable. Please try again shortly.',
  INTERNAL_SERVER_ERROR: 'An unexpected error occurred while processing the request.',
  METHOD_NOT_ALLOWED: 'This request method is not supported.',
  UNSUPPORTED_MEDIA_TYPE: 'This request format is not supported.',
  NOT_ACCEPTABLE: 'The requested response format is not supported.'
};

export function apiError(error: unknown): ApiError {
  const failure = error as { status?: number; name?: string; error?: unknown };
  const status = failure?.name === 'TimeoutError' ? 504 : failure?.status ?? 0;
  let body: any = failure?.error;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const suppliedCode = body?.errorCode;
  const fallback = status === 0 || status >= 502 ? 'SERVICE_UNAVAILABLE'
    : status === 401 ? 'AUTHENTICATION_REQUIRED'
    : status === 403 ? 'ACCESS_DENIED'
    : status === 404 ? 'RESOURCE_NOT_FOUND'
    : status === 409 ? 'CONFLICT'
    : status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'INVALID_REQUEST';
  const errorCode = typeof suppliedCode === 'string' && Object.hasOwn(descriptions, suppliedCode) ? suppliedCode : fallback;
  const fieldErrors: Record<string, string> = {};
  if (errorCode === 'VALIDATION_FAILED' && body?.fieldErrors && typeof body.fieldErrors === 'object') {
    for (const [field, message] of Object.entries(body.fieldErrors)) {
      if (typeof message === 'string') fieldErrors[field] = message.slice(0, 300);
    }
  }
  return {
    status, errorCode, description: descriptions[errorCode],
    reasonCode: errorCode === 'VALIDATION_FAILED' ? 'INVALID_REQUEST_FIELDS' : undefined,
    correlationId: typeof body?.correlationId === 'string' && /^[a-f0-9-]{36}$/i.test(body.correlationId) ? body.correlationId : undefined,
    fieldErrors: Object.keys(fieldErrors).length ? fieldErrors : undefined
  };
}

export function applyFieldErrors(form: FormGroup, error: unknown): Record<string, string> {
  const fields = apiError(error).fieldErrors || {};
  if (Object.keys(fields).length) scrollToTopOnError();
  for (const field of Object.keys(fields)) {
    const control = form.get(field);
    control?.setErrors({ ...control.errors, serverValidation: true });
    control?.markAsTouched();
  }
  return fields;
}

@Injectable({ providedIn: 'root' })
export class ApiNotifications {
  readonly error = signal<(ApiError & {requestPath?: string}) | null>(null);
  dismiss(): void { this.error.set(null); }
}

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const notifications = inject(ApiNotifications);
  return next(request).pipe(catchError(error => {
    if (!request.url.startsWith('/api')) return throwError(() => error);
    const normalized = apiError(error);
    scrollToTopOnError();
    if (normalized.status === 0 || normalized.status >= 500) notifications.error.set({...normalized,requestPath:request.url.split(/[?#]/,1)[0]});
    return throwError(() => new HttpErrorResponse({
      status: normalized.status,
      headers: error.headers,
      url: error.url,
      // The alias supports existing screens while all machine decisions use errorCode.
      error: { ...normalized, message: normalized.description }
    }));
  }));
};
