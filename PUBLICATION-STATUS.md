# Current publication status — December 23, 2026

This update adds name search to Movie + TV Extras. Type a movie or show name (for example "Home Alone") instead of an IMDb ID. A confirmation window shows the poster, title and year, and asks if it is the one you wanted. "No" shows other matches without repeats. For TV shows, a second window picks the season and episode with real episode names. The source picker (VidSrc and Videasy) stays. Manual IMDb ID or link entry is still available through "Use an IMDb ID instead". Continue Watching now saves the title and year, and Recommended shows the poster. Search uses Cinemeta (free, no API key, no new dependencies).

- GitHub: https://susysam.github.io/
- Firebase: https://susysam-2ae6e.web.app/ and https://susysam-2ae6e.firebaseapp.com/
- Repository/Actions: https://github.com/susysam/susysam.github.io/actions

Validation of this code: 26 scripts parse, 37 unit/build tests, backup/import regressions, 135 isolated browser checks, and the movie player regression checks (name search, confirmation window, other matches, TV season/episode selection and fallback, IMDb ID/link fallback, Continue Watching title and poster, both sources). A headless Chrome check against the real Cinemeta API found "Home Alone" (1990, poster shown) and "breking bad" (Breaking Bad, seasons 1–5, real episode names) with zero page errors. GitHub Pages and Firebase Hosting stay available. No CSP, `X-Frame-Options` or `Permissions-Policy` header is enforced.
