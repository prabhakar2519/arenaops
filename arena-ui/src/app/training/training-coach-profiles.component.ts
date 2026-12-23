import {Component,EventEmitter,OnInit,Output,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {forkJoin} from 'rxjs';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {TrainingService,AcademyStaff,AcademySport} from './training.service';
import {TrainingCommandApi} from './training-command.service';
import {AuthService} from '../services/auth';
import {apiError} from '../api-error';
export interface CoachingProfile {staffId?:number;version?:number;experienceYears:number;qualifications:string;expertise:string;active:boolean;}
export interface CoachingProfileView {profile:CoachingProfile;staff:AcademyStaff;}
@Component({selector:'ao-training-coach-profiles',standalone:true,imports:[CommonModule,FormsModule,ArenaFormsModule],template:`
 <p>Coaching profiles reuse existing staff identity. Permissions remain managed in Staff &amp; Coaches.</p>
 <p *ngIf="loading" role="status">Loading coach profiles…</p><p *ngIf="error" role="alert">{{error}}</p><p *ngIf="message" role="status">{{message}}</p>
 <article *ngFor="let row of profiles"><h3>{{row.staff.name}}</h3><p>{{row.profile.qualifications}}</p><button type="button" (click)="edit(row)">Edit {{row.staff.name}}</button></article>
 <form #editor="ngForm" id="coach-profiles" (ngSubmit)="save(false)">
 <label>Staff member<select name="staff" [(ngModel)]="staffId"><option [ngValue]="0">Select staff</option><option *ngFor="let s of staff" [ngValue]="s.id">{{s.name}}</option></select></label>
 <label>Experience (years)<input name="experience" type="number" min="0" max="80" required [(ngModel)]="profile.experienceYears"></label>
 <label>Qualifications<textarea name="qualifications" maxlength="2000" [(ngModel)]="profile.qualifications"></textarea></label>
 <label>Expertise<textarea name="expertise" maxlength="2000" [(ngModel)]="profile.expertise"></textarea></label>
 <label><input name="active" type="checkbox" [(ngModel)]="profile.active">Active coaching profile</label>
 <fieldset><legend>Sport specializations</legend><label *ngFor="let s of sports"><input type="checkbox" [name]="'sport'+s.id" [checked]="sportIds.has(s.id)" (change)="toggle(s.id)">{{s.name}}</label></fieldset>
 <footer><button [disabled]="busy||editor.invalid||!staffId">Save coach profile</button><button type="button" *ngIf="auth.hasRole('OWNER')" [disabled]="busy||editor.invalid" (click)="save(true)">Save my owner coaching profile</button></footer></form>
 `,styles:[`:host{display:block}form>label{display:grid;gap:6px;margin:12px 0}fieldset label{display:flex;gap:8px;margin:10px 0}footer{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}`]})
export class TrainingCoachProfilesComponent implements OnInit {
 private training=inject(TrainingService);private api=inject(TrainingCommandApi);auth=inject(AuthService);
 @Output() saved=new EventEmitter<void>();@Output() busyChange=new EventEmitter<boolean>();
 profiles:CoachingProfileView[]=[];staff:AcademyStaff[]=[];sports:AcademySport[]=[];staffId=0;sportIds=new Set<number>();profile:CoachingProfile={experienceYears:0,qualifications:'',expertise:'',active:true};loading=true;busy=false;error='';message='';
 ngOnInit(){this.load();}
 load(){this.loading=true;forkJoin({profiles:this.api.coachProfiles(),staff:this.training.all<AcademyStaff>('staff'),sports:this.training.all<AcademySport>('sports')}).subscribe({next:r=>{this.profiles=r.profiles;this.staff=r.staff;this.sports=r.sports.filter(s=>s.training);this.loading=false;},error:e=>{this.loading=false;this.error=apiError(e).description;}});}
 toggle(id:number){this.sportIds.has(id)?this.sportIds.delete(id):this.sportIds.add(id);}
 edit(row:CoachingProfileView){this.staffId=row.staff.id;this.profile={...row.profile};this.sportIds=new Set(row.staff.sportIds);}
 save(owner:boolean){if(this.busy||!owner&&!this.staffId)return;this.busy=true;this.busyChange.emit(true);this.error='';this.api.saveCoachProfile(owner?'self':this.staffId,{...this.profile,sportIds:[...this.sportIds]}).subscribe({next:profile=>{this.profile={...profile};this.staffId=profile.staffId??this.staffId;this.busy=false;this.busyChange.emit(false);this.message='Coach profile saved.';this.saved.emit();this.load();},error:e=>{this.busy=false;this.busyChange.emit(false);this.error=apiError(e).description;}});}
}
