# Sports arena Android icon — 28 November 2026

Updated the launcher icon to a teal ArenaOps stadium/court symbol with white markings, mint stands and a small gold entrance accent. All artwork is code-native SVG/vector, with no downloaded image or additional dependency.

APK: `artifacts/arenaops-sit-debug.apk`, version 1.0.2 (code 3). Install over the previous ArenaOps debug build; signing certificate matches. Launch from the app icon. Authentication, SIT backend, native fullscreen and web UI are unchanged.

Editable source: `mobile/icons/arena-launcher.svg`.
Preview: `mobile/icons/arena-launcher-preview.png`.
Regenerate: `node scripts/generate-android-icons.mjs`, then `npm run android:apk` with the existing SDK/JDK setup.

Changed files: source SVG, generator script, adaptive foreground/monochrome vectors under `android/app/src/main/res/drawable`, square/round launcher PNGs at five mipmap densities, adaptive launcher definitions for v26 and v33, launcher background color and Android version metadata. Existing unused stock foreground PNGs are no longer referenced by the adaptive icon. Application labels and manifest remain unchanged.

Verified: all ten PNG dimensions, vector XML validity, Android/Angular APK build, packaged adaptive/monochrome resources, SIT config, app/version, ZIP integrity/alignment, debug signature and same certificate as the previous APK. No physical launcher/device testing was performed. No behavioral tests were added or rerun for this asset-only update. Original launcher resources and previous APK are retained in the ignored `artifacts/android-build/sports-icon-*` backup alongside the build and verification evidence.

SHA-256: `dd1f26710ebfe192b710ab31c207d78d9d05c1207890ec2eb7de9b49e123b773`
