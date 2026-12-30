// Business-logic harnesses do not render presentation components. Browser tests
// exercise the real shared cards and icons, including projected action buttons.
import fs from 'node:fs';import ts from 'typescript';
// Pure, import-free navigation model is executed for real so harnesses test actual visibility rules.
export const navigationConfigURL='data:text/javascript;base64,'+Buffer.from(ts.transpileModule(fs.readFileSync(new URL('../src/app/navigation/navigation.config.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64');
const component=name=>'data:text/javascript,'+encodeURIComponent(`export class ${name} {}`);
export const presentationAliases={
 '../actions/action-entry.component':'data:text/javascript,'+encodeURIComponent('export class ActionEntryComponent {} export class ActionCountComponent {}'),
 '../navigation/navigation.config':navigationConfigURL,
 '../finance/finance.service':'data:text/javascript,'+encodeURIComponent('export class BusinessMoneyPipe {} export class BusinessCurrencySymbolPipe {}'),
 './standard/form-standard.module':component('ArenaFormsModule'),
 '../ui/standard/form-standard.module':component('ArenaFormsModule'),
 '../standard/form-standard.module':component('ArenaFormsModule'),
 '../play/session-operations.component':component('SessionOperationsComponent'),
 '../ui/navigation-icon.component':component('NavigationIconComponent'),
 '../branding/product-logo.component':component('ProductLogoComponent'),
 '../branding/product-brand':'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(fs.readFileSync(new URL('../src/app/branding/product-brand.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'),
 '../ui/sport-icon.component':component('SportIconComponent'),
 '../ui/facility-card.component':component('FacilityCardComponent'),
 '../facilities/facility-visual.component':component('FacilityVisualComponent'),
 '../presence/team-presence.component':component('TeamPresenceComponent'),
 '../presence/presence-badge.component':component('PresenceBadgeComponent'),
 '../presence/presence.service':'data:text/javascript,'+encodeURIComponent('export class TeamPresenceApi {} export class PresenceClient { start(){} } export const presenceLabel=s=>String(s); export const lastSeenText=()=>"";')
};
