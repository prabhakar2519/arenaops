import {Component,Input} from '@angular/core';
/**
 * Flat top-down badminton court (13.4 m × 6.1 m at 20 px/m) with regulation markings:
 * doubles/singles sidelines, long service lines, short service lines, centre lines and the net.
 */
@Component({selector:'ao-court-visual',standalone:true,template:`
<svg viewBox="0 0 284 138" role="img" [attr.aria-label]="surfaceType==='WOODEN'?'Wooden badminton court':'Synthetic badminton court'" [class.wooden]="surfaceType==='WOODEN'">
 <rect class="surround" x="0" y="0" width="284" height="138" rx="10"/>
 <rect class="floor" x="8" y="8" width="268" height="122" rx="2"/>
 <g class="lines" fill="none">
  <rect x="8" y="8" width="268" height="122"/>
  <path d="M8 17.2H276M8 120.8H276M23.2 8V130M260.8 8V130M102.4 8V130M181.6 8V130M8 69H102.4M181.6 69H276"/>
 </g>
 <path class="net-shadow" d="M143.5 6V132"/><path class="net" d="M142 6V132"/>
 <circle class="post" cx="142" cy="5" r="2.6"/><circle class="post" cx="142" cy="133" r="2.6"/>
</svg>`,styles:[`
:host{display:block;width:100%;min-width:0}
svg{display:block;width:100%;max-height:170px}
.surround{fill:color-mix(in srgb,var(--fusion-court) 72%,var(--fusion-stadium))}
.floor{fill:var(--fusion-court)}
.lines{stroke:var(--fusion-on-stadium);stroke-width:1.6;stroke-linejoin:round;opacity:.95}
.net{stroke:var(--fusion-on-stadium);stroke-width:3;stroke-linecap:round}
.net-shadow{stroke:var(--fusion-stadium);stroke-width:2.6;opacity:.35}
.post{fill:var(--fusion-on-stadium);stroke:var(--fusion-stadium);stroke-width:1}
.wooden .surround{fill:color-mix(in srgb,var(--fusion-hardwood) 70%,var(--fusion-mahogany))}
.wooden .floor{fill:var(--fusion-hardwood)}
.wooden .lines{stroke:var(--fusion-stadium);opacity:.85}
.wooden .net{stroke:var(--fusion-stadium)}
.wooden .post{fill:var(--fusion-stadium);stroke:var(--fusion-on-stadium)}
`]})
export class CourtVisualComponent {@Input() surfaceType:string|null|undefined;}
