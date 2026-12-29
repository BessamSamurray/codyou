# codyou

COD YOU — Flutter iOS app (Arabic RTL merchant app).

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

## iOS IPA via Codemagic (not GitHub Actions)

The unsigned sideload IPA is built by Codemagic using `codemagic.yaml` at
the repository root (workflow `ios-unsigned`, macOS, Flutter 3.50.3). It
triggers on pushes to `main` that change `codyou-flutter/**`, runs
`flutter pub get` / `analyze` / `test`, builds with
`flutter build ipa --release --no-codesign`, and publishes
`CodYou-unsigned.ipa` as a build artifact to download and sideload.
GitHub Actions does not build IPA files for this project.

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
