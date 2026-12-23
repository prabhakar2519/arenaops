// Workspace access for component unit tests: the real service for navigation/guard behaviour, and a landing-only
// adapter for login/home redirects whose tests assert that the server landing policy is followed.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {navigationConfigURL} from './presentation-fixture.mjs';
const require=createRequire(import.meta.url);
const href=module=>pathToFileURL(require.resolve(module)).href;
/** Loads the production WorkspaceAccessService with the caller's command-centre, auth and running-session stubs. */
export async function realWorkspaceAccess(load,{commandURL,authURL,sessionURL}){
 return load('../src/app/navigation/workspace-access.service.ts',{'../command-centre/command-centre.service':commandURL,'../services/auth':authURL,'../sessions/running-sessions.service':sessionURL,'./navigation.config':navigationConfigURL});
}
/** Landing-only adapter: resolves to the server landing path from the injected CommandCentreApi. */
export function landingWorkspaceAccessURL(commandURL){
 return 'data:text/javascript;base64,'+Buffer.from(`import {inject,Injectable} from '${href('@angular/core')}';import {map} from '${href('rxjs')}';import {CommandCentreApi} from '${commandURL}';
export class WorkspaceAccessService {commandCentre=inject(CommandCentreApi);landing(){return this.commandCentre.context().pipe(map(c=>c.landingPath));}reset(){}}
Injectable({providedIn:'root'})(WorkspaceAccessService);`).toString('base64');
}
