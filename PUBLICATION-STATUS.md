# Current publication status — December 23, 2026

This update restores the original page titles (no `| susysam` suffix), removes MeowTV from Movie + TV Extras, adds Videasy as Source 2 next to the original VidSrc player (shown in a "Choose a source" window after Play, separate from Extras), adds Season and Episode inputs for TV shows, and remembers the chosen source in Continue Watching. It also refreshes the shared UI: one system font across pages, softer colors and shadows, calmer Games cards, and consistent buttons, radii and focus rings.

- GitHub: https://susysam.github.io/
- Firebase: https://susysam-2ae6e.web.app/ and https://susysam-2ae6e.firebaseapp.com/
- Repository/Actions: https://github.com/susysam/susysam.github.io/actions

Validation of this code: 26 scripts parse, 37 unit/build tests, backup/import regressions, 132 isolated browser checks, and the movie player regression checks (source picker, TV season/episode links, Continue Watching source restore). Real playback was tested in headless Chrome with normal browser settings: VidSrc and Videasy both played Avengers: Endgame (movie) and Game of Thrones season 1 episode 1 (TV), and the video time moved forward in each case. VidSrc needed a click on its poster Play button, and its devtools-blocker script was blocked for the automated test only. GitHub Pages and Firebase Hosting stay available. No CSP, `X-Frame-Options` or `Permissions-Policy` header is enforced.
