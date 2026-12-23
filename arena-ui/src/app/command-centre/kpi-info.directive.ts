import {AfterViewInit,Directive,ElementRef,OnDestroy,inject} from '@angular/core';

/** Native top-layer help escapes card clipping; older WebViews use a body portal. */
@Directive({selector:'details[aoKpiInfo]',standalone:true})
export class KpiInfoDirective implements AfterViewInit,OnDestroy {
 private readonly host=inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
 private popup?:HTMLElement;private anchor?:HTMLElement;private portal=false;private cleanup:Array<()=>void>=[];
 ngAfterViewInit(){
  this.popup=this.host.querySelector<HTMLElement>('.kpi-explanation')||undefined;
  this.anchor=this.host.querySelector<HTMLElement>('summary')||undefined;
  if(!this.popup||!this.anchor)return;
  const popup=this.popup,anchor=this.anchor;
  popup.id=popup.id||`kpi-info-${this.host.parentElement?.textContent?.trim().split('ⓘ')[0].replace(/\W+/g,'-')}`;
  anchor.setAttribute('aria-controls',popup.id);anchor.setAttribute('aria-expanded','false');
  if(typeof popup.showPopover==='function')popup.setAttribute('popover','auto');
  else{this.portal=true;document.body.appendChild(popup);popup.hidden=true;}
  const listen=(target:EventTarget,event:string,fn:EventListener,options?:boolean)=>{target.addEventListener(event,fn,options);this.cleanup.push(()=>target.removeEventListener(event,fn,options));};
  listen(this.host,'toggle',()=>{
   anchor.setAttribute('aria-expanded',String(this.host.open));
   if(this.host.open){if(this.portal)popup.hidden=false;else if(!popup.matches(':popover-open'))popup.showPopover();this.position();}
   else if(this.portal)popup.hidden=true;else if(popup.matches(':popover-open'))popup.hidePopover();
  });
  listen(popup,'toggle',()=>{if(!this.portal&&!popup.matches(':popover-open'))this.host.open=false;});
  listen(document,'pointerdown',event=>{if(this.host.open&&!this.host.contains(event.target as Node)&&!popup.contains(event.target as Node))this.host.open=false;},true);
  listen(document,'keydown',event=>{if((event as KeyboardEvent).key==='Escape'&&this.host.open){this.host.open=false;anchor.focus();}},true);
  listen(window,'resize',()=>this.position());listen(document,'scroll',()=>this.position(),true);
  if(window.visualViewport){listen(window.visualViewport,'resize',()=>this.position());listen(window.visualViewport,'scroll',()=>this.position());}
 }
 private position(){
  if(!this.host.open||!this.popup||!this.anchor)return;
  const popup=this.popup,rect=this.anchor.getBoundingClientRect(),view=window.visualViewport;
  const left=view?.offsetLeft||0,top=view?.offsetTop||0,width=view?.width||innerWidth,height=view?.height||innerHeight;
  popup.style.maxWidth=`${Math.max(0,width-24)}px`;popup.style.maxHeight=`${Math.max(0,height-24)}px`;
  const box=popup.getBoundingClientRect();
  popup.style.left=`${Math.max(left+12,Math.min(rect.right-box.width,left+width-box.width-12))}px`;
  const below=rect.bottom+8,above=rect.top-box.height-8;
  popup.style.top=`${Math.max(top+12,Math.min(below+box.height<=top+height-12?below:above,top+height-box.height-12))}px`;
 }
 ngOnDestroy(){for(const dispose of this.cleanup)dispose();if(this.portal)this.popup?.remove();else if(this.popup?.matches(':popover-open'))this.popup.hidePopover();}
}
