import {Page,expect} from '@playwright/test';
// Maps legacy test vocabulary onto the compact Live Floor (shared desktop/mobile terminology, spec §4/§6).
const SHORTCUTS:Record<string,string>={'Reserved sessions':'Reservations','Customer check-ins':'Check-ins','Unsettled sessions':'Unsettled','Recent sessions':'Recent Sessions'};
const STATUS:Record<string,string>={'Available facilities':'Available','Active floor':'Running','All facilities':'All'};
const CODES:Record<string,string>={'English One':'E1','Pool One':'P1'};
export class DashboardPage {
 constructor(readonly page:Page){}
 tab(label:string){
  if(STATUS[label])return this.page.locator('.floor-status').getByRole('button',{name:new RegExp('^'+STATUS[label]+'\\b')});
  return this.page.getByRole('navigation',{name:'Dashboard views'}).getByRole('button',{name:new RegExp('^'+(SHORTCUTS[label]||label))});
 }
 async select(label:string){await this.tab(label).click();}
 metric(label:string){return this.page.locator('.floor-metrics > *').filter({has:this.page.getByText(label,{exact:true})}).locator('strong');}
 facility(name='English One'){const code=CODES[name]||name;return this.page.locator('.facility-row').filter({has:this.page.getByRole('heading',{name:code,exact:true})});}
 async manual(name='',phone=''){await this.facility().getByRole('button',{name:'Start Session',exact:true}).click();const form=this.page.locator('form.dialog').filter({has:this.page.getByRole('heading',{name:'Start English One',exact:true})});await expect(form).toBeVisible();await form.locator('[name=playerName]').fill(name);if(phone)await form.locator('[name=playerMobile]').fill(phone);return form;}
 async stop(){await this.select('Active floor');await this.page.getByRole('button',{name:'Stop Session',exact:true}).first().click();const dialog=this.page.getByRole('dialog');await expect(dialog.locator('.final-amount')).toBeVisible();return dialog;}
}
