# Current publication status — December 23, 2026

This update refreshes the Home page navigation (start27.html). The Games + Apps, Tabs, Movie + TV, Settings, and Account controls now share one style: soft purple rounded tiles with lightweight inline SVG line icons (24 px glyphs, 1.6 px stroke, currentColor), the same corners, spacing, and hover lift with a purple ring. The account control is now an icon tile: it links to the sign-in page when signed out and logs out when signed in, with tooltips and a green signed-in status dot. Login, logout, account, and cloud sync behavior are unchanged. Words mode still shows the three purple text buttons with the smaller Settings and Account tiles. Light and dark themes both use theme variables. The three old PNG nav icons (games.png, tab.png, movies.png, about 150 KB) were removed, and the Settings toggle wording changed from "Images" to "Icons". No CSP, `X-Frame-Options` or `Permissions-Policy` header is enforced.

- GitHub: https://susysam.github.io/
- Firebase: https://susysam-2ae6e.web.app/ and https://susysam-2ae6e.firebaseapp.com/
- Repository/Actions: https://github.com/susysam/susysam.github.io/actions

Validation of this code: 26 scripts parse, 37 unit/build tests, backup/import regressions, 138 isolated browser checks, and the movie player regression checks. Browser checks cover the five matching 56 px icon tiles, SVG-only nav (no images), the signed-in status dot and logout tooltip, the signed-out login tile, and Words mode. Screenshots of the Home navigation were inspected in light and dark mode at 1280, 390, and 320 px, in Icons and Words modes, signed in and signed out, with a hover state. GitHub Pages and Firebase Hosting stay available. No paid service, API key, or new dependency was added.
