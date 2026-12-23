# Current publication status — December 23, 2026

This update hides the Continue Watching button completely when there is no valid watch history, and shows it again as soon as valid history exists (playback, another tab, or cloud sync), while keeping the saved history format and sync unchanged. The Home page navigation is cleaner: 56 px rounded icon tiles with matching 56 px settings gear, 46 px text buttons and account buttons with 14 px corners, even gaps, soft shadows, a clear hover lift with a purple focus ring, and a brighter accent in dark mode. Movie + TV keeps VidSrc and Videasy as its two sources; XPass (play.xpass.top) was reviewed and not added because it has no visible operator, licensing, or terms, uses ad and analytics scripts, and has a young hidden-owner domain. Extras stays because it holds two unique external destinations (Cinecat and GoTV Series) that the source picker does not replace. No CSP, `X-Frame-Options` or `Permissions-Policy` header is enforced.

- GitHub: https://susysam.github.io/
- Firebase: https://susysam-2ae6e.web.app/ and https://susysam-2ae6e.firebaseapp.com/
- Repository/Actions: https://github.com/susysam/susysam.github.io/actions

Validation of this code: 26 scripts parse, 37 unit/build tests, backup/import regressions, 137 isolated browser checks, and the movie player regression checks (source picker, name search, confirmation, TV season/episode dropdowns and fallback, IMDb ID/link fallback, Continue Watching hidden without history and auto-shown with history, source/title/poster restore, Extras inline/popup). Screenshots of the Home page and player were inspected in light and dark mode at 1280, 390 and 320 px wide. GitHub Pages and Firebase Hosting stay available. No paid service, API key, or new dependency was added.
