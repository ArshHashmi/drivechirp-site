# drivechirp.com

Static site with no build step. Pages live in folders, so the addresses are clean:
`/`, `/support`, `/get`, `/privacy`, `/terms`, `/safety`, `/health-data` (and `404.html` for anything else).

## Publishing

It's hosted on GitHub Pages from the public repo `ArshHashmi/drivechirp-site` (branch `main`), which holds only
this folder. `CNAME` sets the domain. To publish changes, run this from the app repo after committing:

    git push https://github.com/ArshHashmi/drivechirp-site.git "$(git subtree split --prefix=website)":main

The live site updates about a minute later.

## The App Store link

Every "Get the app" button goes to **`/get`**. That's also the link to use in bios and posts. At launch, open
`get/index.html`, uncomment the `<meta http-equiv="refresh">` line, and paste in the App Store URL. `/get` then
sends people straight to the App Store. Until then it shows a "coming to the App Store" page.

## Legal pages

`/privacy`, `/terms`, `/safety` and `/health-data` are the app's own legal text, word for word, wrapped in the
site's header and footer. When the text changes in the app, regenerate the pages there (`npm run legal:pages`),
then rebuild here:

    node scripts/website.mjs "<folder with the generated pages>"   # defaults to ~/Desktop/Chirp legal pages

The same script stamps the shared header, footer and company details into every page.

## Rules this site keeps

- No analytics, pixels, session replay, chat widgets or third-party embeds, and fonts are served from this
  folder. The Privacy Policy promises this. Keep it that way.
- WCAG 2.1 AA: alt text on every image, 4.5:1 text contrast, visible focus, a skip link, labelled controls,
  and the hero animation stops for reduced motion.
- Real prices only (no "was" prices), no "unlimited voice", no phones in a driver's hand, no speeding.
- `hero.js` draws the animated map in the hero; the names and cars in it are examples, and the caption says so.
