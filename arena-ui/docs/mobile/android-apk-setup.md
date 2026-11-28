# ArenaOps Android SIT debug APK

## Build result — 25 November 2026

Successfully built on the existing `feature/android-capacitor-apk` branch using the
Capacitor integration already present in the working tree. Existing unrelated
uncommitted changes were preserved. No production configuration or remote realm
configuration was changed.

APK:

`/home/prabhu/Prabhu/Projects/arenops/arena-ui/artifacts/arenaops-sit-debug.apk`

- Name: ArenaOps
- Application ID: `in.arenaops.app`
- Version: 1.0 (code 1)
- Size: 5,915,276 bytes
- SHA-256: `d263ce26b19f2dfce58d0030a12a29fc9358b7b99c2312796ec5ba11ba10dc7c`
- Minimum SDK: 23; compile/target SDK: 35
- Debug signing verified with `apksigner` (v1 and v2); ZIP alignment verified
- Packaged runtime: SIT, realm `arena-sit`, identity `https://sit.arenaops.in/auth`
- Packaged permissions include Internet and camera for the existing scanner
- Cleartext traffic and Android backups disabled

The original Gradle output also exists at
`android/app/build/outputs/apk/debug/app-debug.apk`.
Build logs, signature output, package/manifest details, test output, SIT checks and
APK verification JSON are under `artifacts/android-build/`. The checksum is also
saved beside the APK as `arenaops-sit-debug.apk.sha256`.

## Install on your phone

Enable Developer options and USB debugging, connect USB, and approve the computer
on the phone. From a terminal:

```sh
/home/prabhu/Android/Sdk/platform-tools/adb devices
/home/prabhu/Android/Sdk/platform-tools/adb install -r /home/prabhu/Prabhu/Projects/arenops/arena-ui/artifacts/arenaops-sit-debug.apk
/home/prabhu/Android/Sdk/platform-tools/adb shell am start -n in.arenaops.app/.MainActivity
```

Alternatively, copy the APK to the phone and open it in Files, allowing that app to
install unknown apps when prompted. A differently signed older APK cannot be
updated in place; decide whether to uninstall it first, which clears its data.
This is a debug testing build, not a production/Play Store release.

Installation, native launch, device UI, authentication and camera operation have
**not** been tested. No phone/emulator was launched or inspected during this build.

## Required SIT authentication configuration

An unauthenticated HTTPS check returned HTTP 200 from SIT `/api/readiness`.
However, an Authorization Code + PKCE request using the Android callback returned
**HTTP 400 with a redirect_uri error**. Login cannot complete until this is fixed.

In **SIT realm `arena-sit` only**, on the existing `arena-ui` client, add these exact
entries while retaining all current web entries:

- Valid redirect URI: `in.arenaops.app://auth/login/callback`
- Valid post logout redirect URI: `in.arenaops.app://auth/logout`

Retain the existing Standard Flow, PKCE S256 and other authentication settings.
Do not enable password grants, add wildcards, change roles/scopes/claims or import
another realm. These entries were **not applied** by this task. No authenticated
SIT request, login/logout flow, reset flow or workspace routing was verified.

The app opens Keycloak in a system Custom Tab, then handles the exact custom-scheme
callback through the App plugin and existing Angular callback. Random state and
single-use S256 PKCE validation remain in place. The existing Arena Login BFF
exchanges the authorization code and retains tokens server-side; there is no
Angular password collection or Direct Access Grant.

The Android API interceptor maps `/api` calls to `https://sit.arenaops.in`.
CapacitorHttp is enabled to use native networking for XHR/fetch and the BFF cookie
session. Cookie persistence/expiry, browser-to-app return and process-death behavior
still need physical-device verification. A killed WebView loses sessionStorage;
restart sign-in instead of persisting the verifier insecurely. Verified HTTPS App
Links would require additional hosted configuration; this APK uses the declared
private scheme and PKCE. No BFF or Core endpoint changes were required.

## Rebuild

Current toolchain: Node 20.20.0, full OpenJDK 21.0.13.0.3, SDK at
`/home/prabhu/Android/Sdk`, Gradle wrapper 8.11.1, Android Gradle Plugin 8.7.2.
Capacitor core/android/cli are exactly pinned to 7.6.10, App to 7.1.2 and Browser
to 7.0.5. SDK Platform 35 and Build-Tools 35.0.0 were present. Gradle automatically
installed its default Build-Tools 34.0.0 under the existing SDK using accepted
licenses; compile/target SDK remain 35.

From `arena-ui`:

```sh
export ANDROID_HOME=/home/prabhu/Android/Sdk
export ARENA_ANDROID_JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
npm ci
npm run android:apk
```

To reuse the dependency cache downloaded by this run, optionally set
`GRADLE_USER_HOME=/tmp/arenaops-gradle` (temporary directory; not durable storage).
The build script prefers the installed JDK 21 and checks that javac is present.
The ignored `android/local.properties` also points to the installed SDK.

`android:apk` runs the separate `android-sit` Angular build, `cap sync android`,
`assembleDebug` and the final APK copy. Re-run the complete command after Angular
changes; invoking only Gradle can package stale web assets. `android:sync` rebuilds
and syncs without compiling an APK; `android:open` opens Android Studio.

The normal Angular web build remains separate. Android uses
`dist/arena-ui-android/browser` and `mobile/sit/arena-config.js`; web uses its existing
runtime-config deployment. The local HTTPS WebView loads packaged assets; no remote
`server.url`, wildcard navigation or production backend is configured. Native API
requests fail closed if packaged with a non-SIT environment/identity URL.

## Checks actually performed

- `npm run android:apk`: passed; Gradle `BUILD SUCCESSFUL`, 139 tasks executed.
- `npm run build`: normal optimized web build passed.
- `npm test`: 219 passed, zero failures.
- APK ZIP integrity and packaged SIT/application configuration checks: passed.
- `apksigner verify --verbose --print-certs`: passed, Android Debug signer.
- `zipalign -c 4`: passed.
- `aapt dump badging` and packaged manifest inspection: expected app ID/name,
  SDK versions, debug flag, permissions, cleartext/backup restrictions and both
  callback intent-filter paths verified.
- `git diff --check`: passed.

The first restricted Angular invocation stalled and was stopped; the complete build
succeeded with the access needed for dependency downloads and Android tooling.
Gradle reported non-fatal flatDir and SDK XML metadata-version warnings. The signature
checker reported META-INF/v1-entry warnings but exited successfully and verified
both v1 and v2 signatures. Full diagnostics are preserved in the build evidence.

No device/browser E2E suite was run during this build task. Existing mocked UI
viewport tests from earlier work do not establish native Android behavior. After
adding the SIT callback entries, test Owner/Staff sign-in, API data, correct workspace,
logout, session expiry, background/resume, cold start, Android back navigation,
keyboard, camera, dialogs, filters, reservations and billing on the phone.

References: [Capacitor 7 requirements](https://capacitorjs.com/docs/v7/updating/7-0),
[native HTTP](https://capacitorjs.com/docs/v7/apis/http),
[App lifecycle/deep links](https://capacitorjs.com/docs/v7/apis/app).
