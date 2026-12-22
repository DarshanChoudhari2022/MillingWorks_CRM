# Milling Works CRM mobile apps

## iPhone Home Screen installation

Open https://millingworks-crm.vercel.app/crm in Safari. Tap Share, choose **Add to Home Screen**, enable **Open as Web App** if shown, and tap **Add**. Sign in from the new Home Screen icon.

The app includes a standalone manifest and an Apple touch icon. Account → Install app shows the instructions. A network connection is required to sign in and work with CRM data.

## Android APK

The Capacitor Android project is in `android/`, with application ID `com.millingworks.crm`. It bundles the CRM assets and connects to Supabase using the configured project URL and publishable key.

To build, install Node 22 or later, JDK 21, and Android SDK 36. Set `JAVA_HOME` and `ANDROID_HOME`, and copy `.env.example` to `.env.local` with the CRM settings.

```powershell
npm ci
npm run build:native
./android/gradlew.bat -p android assembleDebug
```

The development APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

For a signed release, set `MW_ANDROID_KEYSTORE` to the absolute signing-key path and `MW_ANDROID_STORE_PASSWORD` to its password. The signing alias is `millingworks`. Run `scripts/build-android.ps1`. Keep the signing key and password available for future APK updates.

The release APK is written to `android/app/build/outputs/apk/release/app-release.apk`. Transfer the APK to Android and open it to install. Allow installation for the app used to open the APK if Android requests it.

## Native iOS project

The Capacitor Xcode project is in `ios/App/App.xcodeproj`. On a Mac with Xcode 26 or later, install dependencies, fill in `.env.local`, run `npm run build:native`, then `npm run ios`.

Choose your Apple development team in Signing & Capabilities. Use Xcode to run on a paired device or archive and distribute through TestFlight or another Apple-supported distribution method. An installable `.ipa` requires Apple signing and a compatible provisioning profile. This Windows workspace generates the iOS source project.

Native reports use the system share sheet for CSV export. Native invoice printing uses the platform print sheet.
