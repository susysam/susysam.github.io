# Current publication status — December 24, 2026

The Recommended list on the Movie + TV page (`movie+tv.html`) now shows "Click to choose a source" under each saved title. A saved movie opens the source picker directly. A saved TV show opens the season and episode step, then the source picker. The "Is this the movie/show you wanted?" confirmation window no longer opens for saved titles. Saved titles now also keep the year. The "Search again" button inside the confirmation window is unchanged.

This update adds the season and episode to the Continue Watching label on the Movie + TV page (`movie+tv.html`) when the saved item is a TV show. Example: "Continue Watching: Breaking Bad (2008–2013) · Season 2, Episode 1". Movie labels do not change.

This update retires two parts of the Movie + TV page (`movie+tv.html`). IMDb ID entry is removed: the "Use an IMDb ID instead" toggle, the IMDb ID/link input mode, and the TV season/episode number fields are gone. Users now search by name only, then confirm the title and (for TV) pick the season and episode. A pasted IMDb ID or link is treated as a normal name search. The two sources (VidSrc and Videasy) still work as before, and internal title lookups are unchanged. The Recommended list now shows "Search again" instead of an IMDb ID. Continue Watching ignores old external entries and still hides when there is no saved history. Extras is removed: the Extras button, the panel with Cinecat and GoTV Series, and the inline external player workspace (Open in New Tab, Open in about:blank, Return to Player) are gone. The Anime button, confirmation window, TV picker, source picker and Continue Watching are kept. No CSP, `X-Frame-Options` or `Permissions-Policy` header is enforced.

- GitHub: https://susysam.github.io/
- Firebase: https://susysam-2ae6e.web.app/ and https://susysam-2ae6e.firebaseapp.com/
- Repository/Actions: https://github.com/susysam/susysam.github.io/actions

Validation of this code: 26 scripts parse, 37 unit/build tests, backup/import regressions, the movie player regression checks (name search, confirmation, TV picker, both sources, Continue Watching, Anime workspace, no Extras and no IMDb ID controls), and 138 isolated browser checks. Screenshots of the Movie + TV welcome and Movies screens were inspected in light mode at 1280 px and dark mode at 390 px. GitHub Pages and Firebase Hosting stay available. No paid service, API key, or new dependency was added.
