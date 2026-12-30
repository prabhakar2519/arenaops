import {Component} from '@angular/core';
import {PRODUCT_BRAND} from './product-brand';

@Component({
  selector: 'ao-product-logo',
  standalone: true,
  template: `<img class="light-logo" [src]="brand.logo" alt="" aria-hidden="true"><img class="dark-logo" [src]="brand.logoDark" alt="" aria-hidden="true">`,
  styles: [`:host{display:inline-flex;width:var(--product-logo-size,40px);height:var(--product-logo-size,40px);flex:none;align-items:center;justify-content:center}:host img{width:100%;height:100%;object-fit:contain}.dark-logo{display:none}:host(.dark-surface) .light-logo,:host-context(body.dark-green):host(:not(.light-surface)) .light-logo{display:none}:host(.dark-surface) .dark-logo,:host-context(body.dark-green):host(:not(.light-surface)) .dark-logo{display:block}`],
})
export class ProductLogoComponent {
  readonly brand = PRODUCT_BRAND;
}
