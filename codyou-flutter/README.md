# codyou

COD YOU — Flutter iOS + Android app (Arabic RTL merchant app).

## App flow

First launch: animated motion-graphic splash → 3 intro slides (confirm /
deliver / profit, with looping CSS-style motions: mascot bob, radar rings,
orbiting badges, scooter + wind streaks + pin beacon, floating sparks,
pulsing profit bars) → Q1–Q4 questionnaire → animated "Preparing your
dashboard" progress → "Your dashboard is ready" → Sign In (Google / Apple
buttons, email + password, Face ID quick unlock) / 4-step Sign Up
(name+email, password, store+wilaya, delivery companies) → Arabic merchant
app: Home, Orders (bulk select, filters, CSV), Tracking & shipments
(bordereau, status updates), More (phone confirmation, stock with
`adjust_stock` adjustments, notifications, system states).

New order form and send-to-delivery (12 carrier logos, home/stop-desk,
tracking number + bordereau, error/retry card) are included.

## Builds via Codemagic (not GitHub Actions)

`codemagic.yaml` at the repository root defines two workflows, both
triggered by pushes to `main` that change `codyou-flutter/**`, running
`flutter pub get` / `analyze` / `test` first (Flutter 3.50.3):

- **iOS (`ios-unsigned`):** unsigned sideload IPA (`CodYou-unsigned.ipa`)
  built with `flutter build ipa --release --no-codesign` and packaged by
  hand from the xcarchive.
- **Android (`android-apk`):** release APK (`app-release.apk`) from
  `flutter build apk --release`, signed with the debug key (see
  `android/app/build.gradle.kts`) so it installs anywhere for testing /
  sideloading. For Play Store distribution, switch to an upload keystore
  held in Codemagic secrets.

GitHub Actions does not build IPA/APK files for this project.

Android specifics: applicationId `app.codyou.codyou`, label "Cod You",
custom launcher icons (shield emblem on deep emerald, incl. adaptive icon),
`FlutterFragmentActivity` for `local_auth` (Face ID / fingerprint), and the
INTERNET permission in the release manifest.

Face ID quick unlock (`local_auth`) needs `NSFaceIDUsageDescription` in
`ios/Runner/Info.plist` (already present).

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Learn Flutter](https://docs.flutter.dev/get-started/learn-flutter)
- [Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Flutter learning resources](https://docs.flutter.dev/reference/learning-resources)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
