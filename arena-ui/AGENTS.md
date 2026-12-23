# ArenaOps UI development

For form, modal, drawer, picker and wizard work, follow [the shared UI standard](src/app/ui/standard/README.txt). Import `ArenaFormsModule` in the standalone feature component; `npm test` checks adoption.

Use the shared theme tokens, existing form sections, shared drawer and `UiFeedbackService` confirmations. Preserve native control semantics, workflow constraints, API contracts and business calculations. Do not copy theme CSS into feature styles or add a second confirmation implementation.

Validate changes with the Angular build, unit checks and relevant browser workflows, including light/dark and mobile layouts. Follow the user’s current permissions for native packaging and deployment.
