import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {BadmintonCourtVisualComponent} from './badminton-court-visual.component';

/** Presentation-only artwork: identifiers and pricing always come from the facility. */
@Component({
  selector: 'ao-facility-visual',
  standalone: true,
  imports: [CommonModule, BadmintonCourtVisualComponent],
  template: `<ao-badminton-court-visual *ngIf="sport === 'BADMINTON'; else table" [surfaceType]="surfaceType" [compact]="compact" /><ng-template #table><img *ngIf="tableImage as image; else unknown" [src]="image" alt="" aria-hidden="true" loading="lazy" decoding="async"><ng-template #unknown><span>Table type not configured</span></ng-template></ng-template>`,
  styles: [`:host{display:flex;align-items:center;justify-content:center;min-width:0}ao-badminton-court-visual{width:100%;height:100%}img{display:block;width:100%;height:100%;max-height:180px;object-fit:contain}span{font-size:var(--text-sm);color:var(--text-muted);text-align:center}`]
})
export class FacilityVisualComponent {
  @Input() compact = false;
  @Input() sport: string | null | undefined;
  @Input() surfaceType: string | null | undefined;
  @Input() facilityType: string | null | undefined;
  private readonly tableImages: Readonly<Record<string,string>> = {
    ENGLISH:'/images/facilities/snooker-english.webp',
    SEMI_ENGLISH:'/images/facilities/snooker-semi-english.webp',
    FRENCH:'/images/facilities/snooker-french.webp',
    POOL:'/images/facilities/snooker-pool.webp'
  };
  get tableImage(): string | null {
    const image = this.tableImages[this.facilityType || ''];
    return image ? (this.compact ? image.replace(/\.webp$/, '-compact.webp') : image) : null;
  }
}
