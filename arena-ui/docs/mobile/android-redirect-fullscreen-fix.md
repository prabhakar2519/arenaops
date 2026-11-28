# Android sign-in redirect and fullscreen update — 27 November 2026

The SIT redirect error is repaired on the running Keycloak client. The updated
ArenaOps APK uses an immersive native window, without an application title bar.
The separate Keycloak sign-in Custom Tab intentionally retains its browser URL bar.
After successful authentication, the existing private-scheme callback returns to
ArenaOps. This is still Authorization Code + S256 PKCE through the Arena Login BFF;
passwords are not collected in Angular and tokens are not moved into app storage.

## Updated APK

`/home/prabhu/Prabhu/Projects/Logos Technologies/Arenaops/arenaops/arena-ui/artifacts/arenaops-sit-debug.apk`

- Application: ArenaOps / `in.arenaops.app`
- Version: 1.0.1 (code 2)
- Size: 5,915,858 bytes
- SHA-256: `268d1657c7eee60919884a665da228af72588906812efb3d1025a2155b28f034`
- Verified debug signature matches the previous APK; it can update that installation.
- Loads bundled assets and SIT configuration; no remote Capacitor `server.url`.

Copy/download the APK to the phone and open it in Files to install the update.
Launch **ArenaOps from its app icon**, rather than opening the SIT website in Chrome.
Alternatively:

```sh
/home/prabhu/Android/Sdk/platform-tools/adb install -r "/home/prabhu/Prabhu/Projects/Logos Technologies/Arenaops/arenaops/arena-ui/artifacts/arenaops-sit-debug.apk"
```

No uninstall/data reset is needed for an installation signed by the same debug key.
An unrelated/differently signed build still requires its own update procedure.

## What changed

Application repository:

- `arena-ui/android/app/src/main/java/in/arenaops/app/MainActivity.java`: hide app
  status/navigation bars using AndroidX window insets on launch, resume and focus;
  edge swipes temporarily reveal system navigation. The browser window is separate.
- `arena-ui/android/app/src/main/res/values/styles.xml`: use NoActionBar and an
  explicit post-splash NoActionBar theme.
- `arena-ui/android/app/src/main/AndroidManifest.xml`: explicit keyboard resize.
- `arena-ui/android/app/build.gradle`: version code 2 / 1.0.1.
- `deploy/configure-android-sit-redirects.py`: dry-run by default, additive repair
  confined to `arena-sit` / `arena-ui`, using SIT loopback administration only.
- `deploy/tests/test_android_sit_redirects.py`: five preservation/idempotency tests.
- This document and the rebuilt ignored artifacts/checksum.

Infrastructure repository:

- `keycloak/realm/arena-realm.sit.template.json`: same exact native callback/logout
  entries for fresh SIT realms; production/development templates were not changed.
- `tests/test_android_redirects.py`: four template tests.

Existing unrelated working-tree modifications were preserved. No Angular layout,
BFF APIs, role/scopes/claims, pricing, billing or production settings were changed.

## Applied SIT change

On the existing `arena-sit` realm / `arena-ui` client, these exact entries were added:

- Valid redirect URI: `in.arenaops.app://auth/login/callback`
- Post-logout redirect URI: `in.arenaops.app://auth/logout`

The existing `https://sit.arenaops.in/login` and `/login/callback` entries remain,
as does the web post-logout URL. No wildcard was added; web origins, client type,
standard flow, PKCE and grant settings were preserved. The change used existing
trusted operator SSH access and private loopback Keycloak management. Credentials
were read in remote memory and were not printed or saved in these artifacts.

No application/Keycloak restart or deployment was required for this live client
setting. Existing installs benefit from the redirect fix immediately; reinstall
this APK for the native window changes. The tested helper does not run as part of
normal builds or application startup. Existing infrastructure bootstrap preserves
existing realms, so template edits alone would not have repaired live SIT.

## Actual verification

- Before repair: Android PKCE authorization request returned HTTP 400 / redirect_uri.
- After repair: identical callback request returned HTTP 200 / login form.
- Existing web callback: HTTP 200 / login form.
- Unlisted Android path: still HTTP 400.
- Private admin read-back: exact additions present, repeat operation is a no-op.
- `npm run android:apk`: passed, Gradle BUILD SUCCESSFUL; native Java compiled.
- Existing UI tests: 219 passed, zero failures.
- Redirect helper tests: 5 passed; infrastructure template tests: 4 passed.
- `git diff --check`: passed in the application repository.
- APK signature, same signer as old APK, ZIP integrity/alignment, application/version,
  SIT runtime config, packaged fullscreen method and local asset configuration checked.

No Owner/Staff login, BFF cookie lifecycle, logout return, keyboard/notch behavior,
full-screen appearance, or physical-device/emulator UI was verified. A browser
address during the Keycloak sign-in step is expected, and is not the app dashboard.
The APK was not installed automatically on any phone. Fullscreen behavior still
needs portrait/landscape and keyboard testing on your phone.

Build logs, package checks, public SIT verification, the previous APK, and original
modified native files are stored in `artifacts/android-build/redirect-fullscreen-*`.
SIT allowlist snapshots are also saved privately on the VPS under
`~/.local/state/arenaops/android-sit-redirects-*.json`. Keep existing web entries if
reverting the native redirect additions; do not import/reset an entire realm.

References:
- https://capacitorjs.com/docs/v7/apis/browser
- https://developer.android.com/develop/ui/views/layout/immersive
- https://www.keycloak.org/docs/latest/server_admin/index.html
