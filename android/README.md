# Mercedonius for Android

A small signed app (`com.sae963.mercedonius`, Android 7 and later) that opens
https://mercedonius.sae963.com full screen through Chrome or another supporting
browser. Website changes appear in the app without a new APK.

## Signing key

Kept outside the project in `%USERPROFILE%\Mercedonius-app-signing\`
(`mercedonius-release.jks` and `keystore.properties`, which holds the password).
Back up that folder. Every update must be signed with this key. Never commit it.

## No browser bar

The website must serve `/.well-known/assetlinks.json`
(`public/.well-known/assetlinks.json`) with this key's SHA-256 fingerprint.
Without it the app works but shows a browser address bar.

## Build

Needs JDK 17+, the Android SDK and Gradle 8.14.

    gradle assembleRelease lintRelease

The APK is written to `app/build/outputs/apk/release/app-release.apk`.
For an update, raise `versionCode` and `versionName` in `app/build.gradle` first.
