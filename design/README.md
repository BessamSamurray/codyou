# Stitch design export (cleaned)

Base64 images were extracted to ./images and referenced as /images/<file>.
Copy ./images/* into the app's public/images/.

| Screen             | Mobile                        | Desktop                        |
| ------------------ | ----------------------------- | ------------------------------ |
| Landing            | screens/landing-mobile.html   | screens/landing-desktop.html   |
| Merchant dashboard | screens/dashboard-mobile.html | screens/dashboard-desktop.html |
| Orders table       | screens/orders-mobile.html    | screens/orders-desktop.html    |
| COD checkout       | screens/checkout-mobile.html  | screens/checkout-desktop.html  |

Notes: mobile and desktop are separate fixed layouts (no md:/lg: breakpoints inside).
Icons are Google Material Symbols Outlined. Fonts: Cairo, Tajawal, Red Hat Mono.
