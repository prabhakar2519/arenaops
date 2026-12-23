import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {HostListener} from '@angular/core';
import {NavigationIconComponent} from '../ui/navigation-icon.component';
import {UiFeedbackService} from '../ui/ui-feedback.service';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { customerEmailValidator, trimmedEmailValidator } from './customer-email.validator';
import { apiError, applyFieldErrors, scrollToTopOnError } from '../api-error';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';

export interface AdminCustomer {
  createdAt?:string; paymentActivatedAt?:string; accessUpdatedAt?:string; paymentActivatedBy?:string; accessUpdatedBy?:string;
  emailDelivery?: { status: 'SENT' | 'DISABLED' | 'FAILED'; errorCode?: string; description: string };
  id: number;
  organizationName: string;
  primaryContactName?: string;
  primaryContactEmail?: string;
  primaryContactPhone?: string;
  sports: string[];
  subscriptionType: string;
  billingAmount: number;
  billingCurrency: string;
  trialDurationDays?: number;
  trialStartedAt?: string;
  trialEndsAtDateTime?: string;
  nextBillingDate?: string;
  customerStatus?: string;
  invitationStatus?: string;
  subscriptionStatus?: string;
  paymentStatus?: string;
  accessStatus?: string;
  graceStatus?: string;
  graceEndsAt?: string;
  onboardingCode?: string;
  invitationId?: number;
  onboardingCodeExpiresAt?: string;
  notes?: string;
}

interface AdminDashboard {
  totalCustomers: number;
  activeCustomers: number;
  pendingRegistration: number;
  accessBlocked: number;
  paymentDue: number;
  monthlyRecurringRevenue: number;
  recentCustomers?:AdminCustomer[];
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [ArenaFormsModule,CommonModule, ReactiveFormsModule, FormsModule,RouterLink,NavigationIconComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  readonly router=inject(Router);private route=inject(ActivatedRoute);readonly feedback=inject(UiFeedbackService);
  readonly views:Record<string,{title:string;subtitle:string}>={overview:{title:'Business Overview',subtitle:'Your SaaS business at a glance'},customers:{title:'Customers',subtitle:'Customer accounts, subscriptions and access'},onboarding:{title:'Onboarding',subtitle:'Invitations, activation and trials in one workspace'},subscriptions:{title:'Subscriptions',subtitle:'Current subscription terms and account access'},billing:{title:'Billing & Payments',subtitle:'Subscription billing and existing payment actions'},invite:{title:'Invite Customer',subtitle:'Create a customer invitation with clear subscription terms'}};
  view='overview';search='';statusFilter='ALL';planFilter='';page=0;readonly pageSize=20;
  customersLoaded=false;dashboardLoading=false;customersLoading=false;isActing=false;rowBusy:number|null=null;private loadVersion=0;
  selectedCustomer:AdminCustomer|null=null;menuCustomer:AdminCustomer|null=null;menuX=0;menuY=0;private returnFocus:HTMLElement|null=null;
  dashboard?: AdminDashboard;
  customers: AdminCustomer[] = [];
  isLoading = false;
  isCreating = false;
  message = '';
  isSuccess = false;
  severity: 'success' | 'warning' | 'error' = 'error';
  fieldErrors: Record<string, string> = {};
  actionReason = '';
  graceEndsAt = '';
  paymentAmount = 0;
  paymentReference = '';
  activeActionCustomer: AdminCustomer | null = null;
  activeAction: 'grace' | 'payment' | 'suspend' | 'cancel' | 'reactivate' | null = null;

  planOptions = [
    { value: 'SINGLE', label: 'Single Sport' },
    { value: 'DUAL', label: 'Dual Sports' },
    { value: 'MULTI_SPORTS', label: 'Multi Sports' },
    { value: 'ACADEMY', label: 'Academy' }
  ];

  invitationForm = this.fb.group({
    customerName: ['', [Validators.required, Validators.pattern(/\S/)]],
    ownerName: ['', [Validators.required, Validators.pattern(/\S/)]],
    ownerEmail: ['', [Validators.required, trimmedEmailValidator], [customerEmailValidator(this.http)]],
    ownerPhone: ['', [Validators.required, Validators.pattern(/\S/)]],
    customerPlan: ['SINGLE', Validators.required],
    trialDays: [7, [Validators.required, Validators.min(0)]],
    invitationExpiryDays: [7, [Validators.required, Validators.min(1)]],
    subscriptionType: ['MONTHLY', Validators.required],
    billingAmount: [0, [Validators.required, Validators.min(0)]],
    notes: ['']
  });

  ngOnInit(): void {
    const email = this.invitationForm.controls.ownerEmail;
    email.statusChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (email.hasError('emailRegistered') || email.hasError('emailCheckFailed')) scrollToTopOnError();
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params=>{const next=params.get('view')||'overview';if(this.view!==(this.views[next]?next:'overview')){this.page=0;this.search='';this.statusFilter='ALL';}this.view=this.views[next]?next:'overview';this.menuCustomer=null;const id=Number(params.get('customer'));this.selectedCustomer=this.customers.find(c=>c.id===id)||null;if(this.selectedCustomer)this.focusDialog();});
    const leadParams=this.route.snapshot.queryParamMap;if(leadParams.get('lead')&&leadParams.get('view')==='invite')this.invitationForm.patchValue({customerName:leadParams.get('business')||'',ownerName:leadParams.get('contact')||'',ownerEmail:leadParams.get('email')||'',ownerPhone:leadParams.get('phone')||'',notes:'Website lead #'+leadParams.get('lead')});
    this.loadAdminData();
  }

  createInvitation(): void {
    if (this.invitationForm.invalid || this.invitationForm.pending || this.isCreating) {
      this.invitationForm.markAllAsTouched();
      this.showMessage('Complete all mandatory invitation fields.', false);
      return;
    }

    const value = this.invitationForm.getRawValue();
    this.fieldErrors = {};
    this.isCreating = true;
    this.http.post<AdminCustomer>('/api/admin/customers/invitations', {
      customerName: value.customerName?.trim(),
      ownerName: value.ownerName?.trim(),
      ownerEmail: value.ownerEmail?.trim(),
      ownerPhone: value.ownerPhone?.trim(),
      sports: [value.customerPlan || 'SINGLE'],
      trialDays: value.trialDays,
      invitationExpiryDays: value.invitationExpiryDays,
      subscriptionType: value.subscriptionType,
      billingAmount: value.billingAmount,
      billingCurrency: 'INR',
      notes: value.notes
    }).subscribe({
      next: customer => {
        this.showInvitationOutcome(customer, false);
        this.isCreating = false;
        this.invitationForm.reset({
          customerPlan: 'SINGLE',
          trialDays: 7,
          invitationExpiryDays: 7,
          subscriptionType: 'MONTHLY',
          billingAmount: 0
        });
        void this.router.navigate(['/admin'],{queryParams:{view:'customers'}});
        this.loadAdminData();
      },
      error: error => {
        this.isCreating = false;
        this.fieldErrors = applyFieldErrors(this.invitationForm, error);
        if (apiError(error).errorCode === 'CUSTOMER_ALREADY_EXISTS') {
          this.invitationForm.controls.ownerEmail.setErrors({ emailRegistered: true });
        }
        this.showMessage(apiError(error).description, false);
      }
    });
  }

  loadAdminData(): void {
    const version=++this.loadVersion;this.isLoading=true;this.dashboardLoading=true;this.customersLoading=true;
    // Reuse the two existing reads. No extra page crawling, per-customer requests or new endpoints.
    this.http.get<AdminDashboard>('/api/admin/dashboard').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:d=>{if(version!==this.loadVersion)return;this.dashboard=d;this.dashboardLoading=false;this.finishLoad();},error:e=>{if(version!==this.loadVersion)return;this.dashboard=undefined;this.dashboardLoading=false;this.showMessage(apiError(e).description,false);this.finishLoad();}});
    this.http.get<AdminCustomer[]>('/api/admin/customers').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:rows=>{if(version!==this.loadVersion)return;this.customers=rows||[];this.customersLoaded=true;this.customersLoading=false;this.page=Math.min(this.page,this.pageCount-1);const id=Number(this.route.snapshot.queryParamMap.get('customer'));this.selectedCustomer=this.customers.find(c=>c.id===id)||null;if(this.selectedCustomer)this.focusDialog();this.finishLoad();},error:e=>{if(version!==this.loadVersion)return;this.customers=[];this.customersLoaded=false;this.customersLoading=false;this.selectedCustomer=null;this.showMessage(apiError(e).description,false);this.finishLoad();}});
  }
  private finishLoad(){this.isLoading=this.dashboardLoading||this.customersLoading;}

  resendInvitation(customer: AdminCustomer): void {
    if(this.rowBusy!==null)return;this.menuCustomer=null;this.rowBusy=customer.id;
    this.http.post<AdminCustomer>(`/api/admin/customers/${customer.id}/invitations/resend`, {}).subscribe({
      next: updated => {
        this.rowBusy=null;this.returnFocus?.focus();this.showInvitationOutcome(updated, true);
        this.loadAdminData();
      },
      error: error => {this.rowBusy=null;this.showMessage(apiError(error).description,false);}
    });
  }

  revokeInvitation(customer: AdminCustomer): void {
    if (!customer.invitationId||this.rowBusy!==null) return;
    this.rowBusy=customer.id;
    this.http.post<AdminCustomer>(`/api/admin/invitations/${customer.invitationId}/revoke`, {
      reason: 'Revoked from admin dashboard'
    }).subscribe({
      next: () => {
        this.rowBusy=null;this.returnFocus?.focus();this.showMessage('Invitation revoked.', true);
        this.loadAdminData();
      },
      error: error => {this.rowBusy=null;this.showMessage(apiError(error).description,false);}
    });
  }

  openAction(customer: AdminCustomer, action: 'grace' | 'payment' | 'suspend' | 'cancel' | 'reactivate'): void {
    this.message='';if(!this.menuCustomer)this.returnFocus=document.activeElement as HTMLElement;this.menuCustomer=null;this.activeActionCustomer = customer;
    this.activeAction = action;
    this.actionReason = '';
    this.paymentAmount = customer.billingAmount || 0;
    this.paymentReference = '';
    this.graceEndsAt = this.dateTimeLocal(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));
    this.focusDialog();
  }

  closeAction(): void {
    if(this.isActing)return;
    this.activeActionCustomer = null;
    this.activeAction = null;this.returnFocus?.focus();
  }

  confirmAction(): void {
    const customer = this.activeActionCustomer;
    if (!customer || !this.activeAction||this.isActing) return;
    if(this.activeAction==='grace'&&!Number.isFinite(new Date(this.graceEndsAt).getTime())){this.showMessage('Choose a valid grace end date and time.',false);return;}
    if(this.activeAction==='payment'&&(!Number.isFinite(this.paymentAmount)||this.paymentAmount<0)){this.showMessage('Enter a valid payment amount.',false);return;}
    this.isActing=true;

    const endpoint = `/api/admin/customers/${customer.id}`;
    let request = this.http.post<AdminCustomer>(`${endpoint}/${this.activeAction}`, { reason: this.actionReason });
    if (this.activeAction === 'grace') {
      request = this.http.post<AdminCustomer>(`${endpoint}/grace-period`, {
        endsAt: new Date(this.graceEndsAt).toISOString().slice(0, 19),
        reason: this.actionReason
      });
    }
    if (this.activeAction === 'payment') {
      request = this.http.post<AdminCustomer>(`${endpoint}/payments`, {
        amount: this.paymentAmount,
        currency: customer.billingCurrency || 'INR',
        paymentReference: this.paymentReference,
        notes: this.actionReason
      });
    }

    request.subscribe({
      next: () => {
        this.isActing=false;this.showMessage('Customer lifecycle updated.', true);
        this.closeAction();
        this.loadAdminData();
      },
      error: error => {this.isActing=false;this.showMessage(apiError(error).description,false);}
    });
  }

  canResend(customer: AdminCustomer): boolean {
    return customer.invitationStatus === 'CREATED' || customer.invitationStatus === 'SENT' || customer.invitationStatus === 'EXPIRED';
  }

  canRevoke(customer: AdminCustomer): boolean {
    return !!customer.invitationId && (customer.invitationStatus === 'CREATED' || customer.invitationStatus === 'SENT' || customer.invitationStatus === 'EXPIRED');
  }

  canGrantGrace(customer: AdminCustomer): boolean {
    return customer.customerStatus === 'ACTIVE' && customer.subscriptionStatus === 'PAYMENT_DUE' && !customer.graceStatus;
  }

  canRecordPayment(customer: AdminCustomer): boolean {
    return customer.customerStatus !== 'INACTIVE' && customer.subscriptionStatus !== 'CANCELLED';
  }

  canSuspend(customer: AdminCustomer): boolean {
    return customer.customerStatus === 'ACTIVE';
  }

  canReactivate(customer: AdminCustomer): boolean {
    return customer.customerStatus === 'INACTIVE' || customer.customerStatus === 'SUSPENDED'
      || (customer.customerStatus === 'ACTIVE' && customer.subscriptionStatus === 'CANCELLED');
  }

  planLabel(customer: AdminCustomer): string {
    const plan = customer.sports?.[0] || 'SINGLE';
    return this.planOptions.find(option => option.value === plan)?.label || plan;
  }

  formatDate(value?: string): string {
    return value ? new Date(value).toLocaleString() : '-';
  }

  private dateTimeLocal(date: Date): string {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }

  private showMessage(message: string, success: boolean): void {
    if (!success) scrollToTopOnError();
    this.message = message;
    this.isSuccess = success;
    this.severity = success ? 'success' : 'error';
    if(success)this.feedback.success(message);
  }

  private showInvitationOutcome(customer: AdminCustomer, resend: boolean): void {
    const sent = customer.emailDelivery?.status === 'SENT';
    if (sent) {
      this.showMessage('Invitation sent. Please check your email.', true);
      return;
    }
    const prefix = resend ? 'Invitation prepared.' : 'Customer created successfully.';
    const detail = customer.emailDelivery?.errorCode === 'EMAIL_DISABLED'
        ? 'Invitation email was not sent because email delivery is currently disabled.'
        : 'Invitation email was not sent. You can resend it when email delivery is available.';
    this.showMessage(`${prefix} ${detail} Activation code: ${customer.onboardingCode || ''}`, false);
    this.severity = 'warning';
  }
  trackByCustomer(_index:number,c:AdminCustomer){return c.id;}
  get heading(){return this.views[this.view];}
  get scopedCustomers(){return this.customers.filter(c=>!this.planFilter||(c.sports?.[0]||'SINGLE')===this.planFilter);}
  count(kind:string):number|null {if(!this.customersLoaded)return null;return this.scopedCustomers.filter(c=>this.matches(c,kind)).length;}
  matches(c:AdminCustomer,kind:string){switch(kind){case 'ACTIVE':return c.customerStatus==='ACTIVE';case 'PAYING':return c.subscriptionStatus==='ACTIVE'&&c.paymentStatus==='PAID';case 'TRIAL':return c.subscriptionStatus==='TRIAL';case 'INVITED':return c.customerStatus==='INVITED';case 'PENDING':return ['CREATED','SENT'].includes(c.invitationStatus||'');case 'DUE':return c.paymentStatus==='DUE';case 'GRACE':return !!c.graceStatus;case 'BLOCKED':return c.accessStatus==='BLOCKED';case 'CANCELLED':return c.subscriptionStatus==='CANCELLED';case 'EXPIRED':return c.invitationStatus==='EXPIRED';case 'REVOKED':return c.invitationStatus==='REVOKED';case 'CONSUMED':return c.invitationStatus==='CONSUMED';default:return true;}}
  get filteredCustomers(){const q=this.search.trim().toLowerCase();return this.scopedCustomers.filter(c=>(this.view!=='onboarding'||!!c.invitationStatus)&&this.matches(c,this.statusFilter)&&(!q||[c.organizationName,c.primaryContactName,c.primaryContactEmail,c.primaryContactPhone,this.planLabel(c)].some(v=>v?.toLowerCase().includes(q))));}
  get pageCount(){return Math.max(1,Math.ceil(this.filteredCustomers.length/this.pageSize));}
  get pageRows(){return this.filteredCustomers.slice(this.page*this.pageSize,(this.page+1)*this.pageSize);}
  get recentCustomers(){return [...this.scopedCustomers].sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')).slice(0,5);}
  get attentionCustomers(){return this.scopedCustomers.filter(c=>c.accessStatus==='BLOCKED'||c.paymentStatus==='DUE'||c.invitationStatus==='EXPIRED').slice(0,5);}
  get renewals(){return this.scopedCustomers.filter(c=>!!c.nextBillingDate&&c.subscriptionStatus==='ACTIVE').sort((a,b)=>a.nextBillingDate!.localeCompare(b.nextBillingDate!)).slice(0,5);}
  get planDistribution(){const rows=this.scopedCustomers,total=rows.length;const plans=this.planOptions.map(p=>({...p,count:rows.filter(c=>(c.sports?.[0]||'SINGLE')===p.value).length}));const other=total-plans.reduce((sum,p)=>sum+p.count,0);if(other)plans.push({value:'OTHER',label:'Other / legacy plans',count:other});return plans.map(p=>({...p,percent:total?p.count/total*100:0}));}
  get invitationSummary(){return this.invitationForm.getRawValue();}
  get invitationPlan(){return this.planOptions.find(p=>p.value===this.invitationSummary.customerPlan)?.label||'Single Sport';}
  money(value:number|null|undefined,currency='INR'){return value==null?'Unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:2}).format(value);}
  number(value:number|null|undefined){return value==null?'Unavailable':new Intl.NumberFormat('en-IN').format(value);}
  human(value?:string){return value?value.toLowerCase().replace(/_/g,' ').replace(/^./,s=>s.toUpperCase()):'Not available';}
  tone(value?:string){if(['BLOCKED','SUSPENDED','INACTIVE','CANCELLED','FAILED'].includes(value||''))return 'danger';if(['DUE','PAYMENT_DUE','EXPIRED'].includes(value||''))return 'warning';if(['CREATED','SENT','INVITED','PENDING'].includes(value||''))return 'violet';if(value==='TRIAL')return 'blue';if(['ACTIVE','ALLOWED','PAID','CONSUMED'].includes(value||''))return 'success';return 'neutral';}
  fieldError(name:string){const field=this.invitationForm.get(name);if(!field?.touched&&!this.fieldErrors[name])return '';if(this.fieldErrors[name])return this.fieldErrors[name];if(field?.hasError('required')||field?.hasError('pattern'))return 'This field is required.';if(field?.hasError('min'))return 'Enter a value at or above the minimum.';if(field?.hasError('email'))return 'Enter a valid email address.';return '';}
  openCustomer(c:AdminCustomer){if(!this.menuCustomer)this.returnFocus=document.activeElement as HTMLElement;this.menuCustomer=null;void this.router.navigate([],{relativeTo:this.route,queryParams:{customer:c.id},queryParamsHandling:'merge'});}
  closeCustomer(){if(this.isActing)return;this.selectedCustomer=null;void this.router.navigate([],{relativeTo:this.route,queryParams:{customer:null},queryParamsHandling:'merge'});this.returnFocus?.focus();}
  openMenu(c:AdminCustomer,event:MouseEvent){const r=(event.currentTarget as HTMLElement).getBoundingClientRect();this.returnFocus=event.currentTarget as HTMLElement;this.menuCustomer=c;this.menuX=Math.max(12,Math.min(r.right-220,innerWidth-232));this.menuY=Math.max(76,Math.min(r.bottom+4,innerHeight-390));setTimeout(()=>document.querySelector<HTMLElement>('.customer-action-menu button')?.focus());}
  requestRevoke(c:AdminCustomer){this.menuCustomer=null;this.feedback.confirm({title:'Revoke invitation?',message:'Revoke the current invitation for '+c.organizationName+'? The existing activation link will no longer be usable.',confirmText:'Revoke Invitation',variant:'destructive'}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok=>{if(ok)this.revokeInvitation(c);});}
  milestones(c:AdminCustomer){return [{label:'Customer created',date:c.createdAt},{label:'Trial started',date:c.trialStartedAt},{label:'Payment activated',date:c.paymentActivatedAt,actor:c.paymentActivatedBy},{label:'Access updated',date:c.accessUpdatedAt,actor:c.accessUpdatedBy}].filter(m=>!!m.date).sort((a,b)=>a.date!.localeCompare(b.date!));}
  private focusDialog(){setTimeout(()=>document.querySelector<HTMLElement>('.action-modal button,.customer-drawer button')?.focus());}
  @HostListener('document:keydown',['$event']) keyboard(event:KeyboardEvent){if(this.feedback.current())return;if(event.key==='Escape'){if(this.isActing)return;if(this.menuCustomer){this.menuCustomer=null;this.returnFocus?.focus();}else if(this.activeAction)this.closeAction();else if(this.selectedCustomer)this.closeCustomer();}if(event.key==='Tab'){const panel=document.querySelector<HTMLElement>('.action-modal')||document.querySelector<HTMLElement>('.customer-action-menu')||document.querySelector<HTMLElement>('.customer-drawer');if(!panel)return;const items=Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled]),a,input,textarea,select')).filter(e=>e.getClientRects().length);const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}}
  @HostListener('window:arenaops-back',['$event']) nativeBack(event:Event){if(this.activeAction||this.selectedCustomer||this.menuCustomer){event.preventDefault();this.keyboard({key:'Escape'} as KeyboardEvent);}}

}
