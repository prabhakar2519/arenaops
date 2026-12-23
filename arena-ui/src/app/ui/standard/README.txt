ArenaOps shared modal and form standard

Required for existing and future feature components:
  import {ArenaFormsModule} from '../ui/standard/form-standard.module';
  @Component({standalone:true,imports:[CommonModule,FormsModule,ArenaFormsModule],...})

Import path is relative to the feature. The module exports native-control,
modal, projected drawer form, and date/time enhancements plus ao-wizard-stepper
and ao-date-range. No third-party framework is required.

Use existing ao-drawer for editors and UiFeedbackService.confirm for decisions.
Never create a second confirmation implementation. Logout remains in the shared
confirmation workflow. Mark close controls data-arena-close or aria-label="Close…".
Mark dismissible backdrops data-arena-dismiss; leave blocking backdrops unmarked.
Use header / body content / footer in native dialog templates; ordinary form
submissions and backend busy flags retain ownership of their existing logic.
The primary drawer footer associates its submit buttons with the original form
using the native form attribute; secondary forms remain in the scrollable body.
Prefer explicit data-size="small|medium|large|xl". Defaults use content complexity.
Large mobile forms occupy the viewport; controls and footer respect safe areas.

Native inputs retain their names, NgModel, validation, min/max/step, readonly and
disabled attributes. Date/time values stay local ISO values; no UTC conversion.
The shared popup validates against a cloned native input with identical constraints.
Existing workflow handlers remain responsible for duration presets, computed end
times, date-range relationships, availability and authoritative financial previews.
Use ao-date-range to group related date controls without adding business rules.

Use ao-wizard-stepper with steps and a zero-based active index. Navigation is
read-only unless navigable=true and stepChange is wired to the existing handler.
Do not reset feature drafts when navigating. Reuse app-form-section, ao-status,
existing summary cards and form footer markup rather than adding feature CSS.

Theme variables belong in src/_arena-forms.scss, loaded after legacy styles.
Never copy palette values into new page styles. Keep semantic error/warning/info
colours independent. Selected choices require a native check/radio or explicit
aria-pressed/aria-selected and a readable state; colour alone is insufficient.

Modal drafts are checked only after input/change and only on dismissal. Untouched
forms close directly. Continue Editing preserves the draft; Discard Changes replays
the original close. Save/error/retry and duplicate-submit prevention stay with the
existing feature and UiFeedbackService busy handling. Do not bypass their guards.
For a saved record that stays open, increment ao-drawer draftRevision (or native
modal arenaDraftRevision) only after authoritative saved data replaces the draft.
This acknowledges the saved baseline without weakening error/retry protection.
Use the existing route canDeactivate protection for nonmodal edit pages.

Verification: npm run build; npm test; npm run e2e:typecheck;
 npx playwright test e2e/specs/global-forms.spec.ts
and the browser regression specifications for each changed workflow.
Never run an APK build or deploy without the user's explicit instruction.
