# drivechirp.com

Static site: upload this whole folder to any static host (Cloudflare Pages, Netlify, Vercel, GitHub Pages)
and point drivechirp.com at it. No build step.

- `index.html`, `support.html`: written by hand.
- `privacy.html`, `terms.html`, `safety.html`, `health-data.html`: generated from the app's own legal text.
- After changing `src/features/legal/documents.ts` (or the header/footer in `scripts/legal-pages.mjs`), run
  `npm run legal:pages`. It rewrites the legal pages and the `<!-- site:… -->` blocks in the hand-written pages.

At launch, put the App Store URL on every `data-app-store` link in `index.html` (two of them), remove their
`aria-disabled`, and change "Coming soon to iPhone" to "Download on the App Store". The header's "Get the app"
button already points at the download section.

App Store Connect: Privacy Policy URL `https://drivechirp.com/privacy.html`, Support URL
`https://drivechirp.com/support.html`, Terms (EULA) `https://drivechirp.com/terms.html`.
