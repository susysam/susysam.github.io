# Current publication status — December 23, 2026

This update contains the site audit fixes: optimized navigation icons, a local favicon, fewer font weights, lazy Firestore loading, saved-link validation, accessibility and SEO improvements, the Cinecat address change, clearer preview and screen-reader status messages, corrected timezone labels, and clickable game cards.

- GitHub: https://susysam.github.io/
- Firebase: https://susysam-2ae6e.web.app/ and https://susysam-2ae6e.firebaseapp.com/
- Repository/Actions: https://github.com/susysam/susysam.github.io/actions

Validation of this code: 26 scripts parse, 37 unit/build tests, backup/import regressions, 119 isolated browser checks, and the movie player regression checks. A local real-account test with a temporary Firebase account passed: sign-up, saving-mode choice, cloud sync, login, logout, and a second browser session. The temporary account and its cloud document were removed after the test. Password reset, real conflict flows, offline use and non-Chrome browsers were not tested live. GitHub Pages and Firebase Hosting stay available. No CSP, `X-Frame-Options` or `Permissions-Policy` header is enforced.
