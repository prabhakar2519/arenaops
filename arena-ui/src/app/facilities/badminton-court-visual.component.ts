import {Component, Input} from '@angular/core';

/** Presentation-only court artwork; an unknown surface is labelled explicitly. */
@Component({
  selector: 'ao-badminton-court-visual',
  standalone: true,
  template: `<img [src]="image" alt="" aria-hidden="true" loading="lazy" decoding="async">`,
  styles: [`:host{display:flex;align-items:center;justify-content:center;min-width:0}img{display:block;width:100%;height:100%;max-height:180px;object-fit:contain}`]
})
export class BadmintonCourtVisualComponent {
  @Input() surfaceType: string | null | undefined;
  @Input() compact = false;
  get image(): string {
    const name = this.surfaceType === 'WOODEN' ? 'wooden' : 'synthetic';
    return `/images/facilities/badminton-${name}${this.compact ? '-compact' : ''}.webp`;
  }
}
