# letstalkbcn.com

Static website for Olga Muñoz's Spanish and Catalan classes. Three language versions:

| File | Language | URL |
|---|---|---|
| `index.html` | Spanish (default) | https://letstalkbcn.com/ |
| `index-ca.html` | Catalan | https://letstalkbcn.com/index-ca |
| `index-en.html` | English | https://letstalkbcn.com/index-en |
| `404.html` | all three | any missing URL |

There is no framework and no server code. The site is plain HTML, one stylesheet, one script, fonts and images.

## How it is deployed

- **Production (letstalkbcn.com): Cloudflare Pages.** The repository root is served as-is. Cloudflare does **not** run a build, so every file the site needs, including the minified CSS and JS, must be committed. Pushing to `main` deploys.
- **Mirror: GitHub Pages** (`olgamhb.github.io/language-teacher-page`), published by `.github/workflows/static.yml` on every push to `main`. It copies the repo without dotfiles, `_headers`, `tools/`, `node_modules` and this README. `_headers` has no effect there, and `404.html` shows unstyled because it uses absolute `/paths`. That's acceptable, since the mirror is secondary.

Because Cloudflare serves the repo root, anything committed is publicly reachable (e.g. `/README.md`, `/tools/build.mjs`, `/css/main.css`). Never commit secrets.

## Source files and generated files

| Edit this (source) | Generated from it, never edit by hand | Loaded by the pages |
|---|---|---|
| `css/main.css` | `css/main.min.css` | `main.min.css?v=<hash>` |
| `js/script.js` | `js/script.min.js` | `script.min.js?v=<hash>` |
| — | the `?v=<hash>` values in `index*.html` and `404.html` | |

Everything else (HTML, images, fonts, `_headers`, `sitemap.xml`, `robots.txt`, `site.webmanifest`) is edited directly and deployed as-is.

## Build locally and commit the minified files

The pages load only `css/main.min.css` and `js/script.min.js`, and Cloudflare does not build anything. So **after every change to `css/main.css` or `js/script.js`, run the build on your computer and commit what it generates.**

Short version, from the repository folder:

```sh
npm --prefix tools ci           # first time only: installs the build tool
npm --prefix tools run build    # after every CSS/JS change: regenerates the .min files and ?v= hashes
git add css/ js/ index.html index-ca.html index-en.html 404.html
git commit -m "Describe the change"
git push origin main            # Cloudflare Pages deploys main
```

The steps below explain each command.

### 1. Prerequisites (once per computer)

- **Git**
- **Node.js 18 or newer**, which includes npm. Check with:
  ```sh
  node -v    # must print v18 or higher
  npm -v
  ```
  If they're missing, install the LTS version from https://nodejs.org (on macOS, `brew install node` also works).

### 2. Install the build tool (once per clone)

Open a terminal in the repository folder (the one that contains `index.html`) and run:

```sh
npm --prefix tools ci
```

This installs esbuild into `tools/node_modules`, which git ignores. Run it again only if `tools/package-lock.json` changes, for example after pulling an esbuild upgrade.

### 3. Run the build (after every CSS or JS change)

From the repository folder:

```sh
npm --prefix tools run build
```

Running `cd tools && npm run build` is equivalent. The output looks like this:

```text
css/main.min.css  47064 bytes (main.css 67353 bytes)
js/script.min.js  13839 bytes (script.js 30062 bytes)
index.html  versions updated
index-ca.html  versions updated
index-en.html  versions updated
404.html  versions updated
css/main.min.css?v=295912a2a8
js/script.min.js?v=2252ee8528
```

The `versions updated` lines appear only when a file's content hash changed. A second run with no edits prints just the sizes and hashes and modifies nothing.

What `tools/build.mjs` does:
- minifies `css/main.css` into `css/main.min.css`, keeping the third-party licence lines in a `/*! */` banner;
- minifies `js/script.js` into `js/script.min.js`;
- computes a SHA-256 of each output and writes its first 10 hex characters as `?v=` on the two references in `index.html`, `index-ca.html`, `index-en.html` and `404.html`, so returning visitors fetch the new file instead of a cached one.

**From the IDE instead of the terminal:**
- **IntelliJ IDEA / WebStorm:** open `tools/package.json` and click the green ▶ next to `"build"`. The first time, install the dependencies: right-click `tools/package.json` → *Run 'npm install'*, or run step 2 in the terminal.
- **VS Code:** *NPM Scripts* panel → `tools/package.json` → `build`.

### 4. Check the result and preview

```sh
git status --short
```

After editing `css/main.css`, you should see the source, its generated file and the four pages, because their `?v=` changed:

```text
 M 404.html
 M css/main.css
 M css/main.min.css
 M index-ca.html
 M index-en.html
 M index.html
```

After editing `js/script.js`, `js/script.js` and `js/script.min.js` are listed too. Run `git diff index.html` to confirm that the build only changed the `?v=` value.

If a source file is modified but its `.min` file and the pages are not, the build was skipped. The one legitimate exception is an edit that only touches comments: minifying strips them, so the output and its hash stay the same.

To see the site the way visitors will:

```sh
npx serve .
```

Then open http://localhost:3000. It uses the same clean URLs as Cloudflare (`/index-ca`, `/index-en`). Check all three languages, at phone width too.

### 5. Commit and deploy

Commit the sources, the generated files and the pages together:

```sh
git add css/ js/ index.html index-ca.html index-en.html 404.html
git commit -m "Update styles"
git push origin main
```

Cloudflare Pages deploys `main` automatically, usually within a few minutes. Its dashboard shows each deployment. Work committed on another branch goes live once it is merged into `main`. Visitors don't need a hard refresh, since the new `?v=` makes their browser download the new files.

### Troubleshooting

| Message or symptom | Cause | Fix |
|---|---|---|
| `command not found: node` / `npm` | Node.js is not installed. | Install it (step 1). |
| `Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild'` | The build tool isn't installed in this clone. | `npm --prefix tools ci` (step 2) |
| `npm error code ENOENT` … `package.json` | `npm run build` was run from the repo root without `--prefix tools`. There is deliberately no `package.json` at the root. | `npm --prefix tools run build` |
| esbuild fails to install or run | Node.js older than 18. | Upgrade Node.js. |
| The live site still shows the old styles or behaviour | The build was skipped, or the `.min` files or pages weren't committed and pushed. | Re-run step 3, check step 4, commit and push. |

`npm warn Unknown user config ...` lines come from your personal `~/.npmrc` and can be ignored.

### If you skip the build

CSS or JS edits **do not go live**, because the pages only load the `.min` files. If you rebuild but don't commit the HTML, the `?v=` stays the same and returning visitors keep the old file for up to 7 days (see Caching).

## Caching (`_headers`)

`_headers` is read by Cloudflare Pages only.

| Path | Browser cache | Consequence for you |
|---|---|---|
| HTML pages | none (Cloudflare default: revalidate every time) | Edits show up as soon as the deploy finishes. |
| `/css/*`, `/js/*` | 1 year, `immutable` | Safe, because the build changes `?v=` whenever the content changes. |
| `/images/*`, `/favicon.ico` | 30 days | Replacing an image **under the same file name** can show the old one to returning visitors for up to 30 days. For an immediate change, use a new file name and update the HTML. |
| `/fonts/*` | 1 year, `immutable` | A changed font **must** get a new file name; otherwise returning visitors keep the old one for a year. |

Rules in `_headers` must not overlap. If two rules match the same path, Cloudflare joins their `Cache-Control` values with a comma, producing contradictory directives.

## Things to be aware of when editing

### All three language pages are separate copies
Any markup change (a section, a class, the head, an icon) has to be repeated in `index.html`, `index-ca.html` and `index-en.html`. Each page has its own testimonials in its language, so their counts differ on purpose. When page content changes, also update `<lastmod>` in `sitemap.xml`.

### CSS (`css/main.css`)
- It was purged against the current markup: rules for classes no page used were removed. **A new class or markup pattern may need CSS added**; old template classes may no longer exist.
- Keep it hand-edited and readable, and let the build minify it. Never edit `main.min.css`.
- The minifier is esbuild on purpose. Lightning CSS was tried and rejected because it rounds numbers (Bootstrap's `58.333333%` grid columns) and rewrites `translate3d()`.
- Reduced motion: a global `prefers-reduced-motion: reduce` rule at the end of the file shortens all animations and transitions to 0.01 ms. The carousel slides opt out with `transition-property: none`. Don't add a transition to `.testimonial-block-three`, or arrow clicks will skip slides when reduced motion is on.

### Fonts
- All text uses **Noto Sans TC**, a CJK font self-hosted as a preloaded Latin variable subset (`fonts/noto-sans-tc-latin.woff2`), paired with a metric-matched `"Noto Sans TC Fallback"` `@font-face` (`size-adjust` / ascent / descent overrides) to prevent layout shift before swap.
- Because Noto Sans TC draws `’` (curly apostrophe) and `·` (Catalan *punt volat*, as in "tranquil·la") **full-width**, a second `@font-face` with `unicode-range` serves those characters, and curly quotes, from a proportional local sans-serif (falling back to `Muli-latin.woff2`). Keep that rule. In text you add, prefer the straight `'`; don't use a middle dot as a separator.

### Icons
There is no icon font. Every icon is **inline SVG** (`<svg class="icon-svg" aria-hidden="true" ...>`) and takes its colour from `currentColor`. The comment at the top of `css/main.css` explains how to add a new one from `fonts/flaticon.svg` (glyph outlines, flipped with `y = 448 - y`). The `fonts/flaticon.*` and `fonts/fontawesome-*` files are kept only as sources; no page loads them.

### Images
- There is no image build. Convert new photos to WebP yourself, e.g. `cwebp -q 80 in.jpg -o out.webp`, and keep the `<picture>` + `srcset` pattern used by the existing photos (`images/teacher/olga2*.webp`, `images/office/oficina*.webp`). Always set `width` and `height` on `<img>` to avoid layout shift.
- Below-the-fold images (including non-repeating decorative layers with `.decor-img`) use `loading="lazy"`. Never lazy-load anything in the first screen.
- The hero's decorative crescent (`.icon-layer-eight` / `.img-background-pattern-03`) is drawn with pure CSS `radial-gradient` instead of an external image so it renders immediately without competing for bandwidth.
- The hero photo `images/teacher/olga.webp` is the desktop LCP element and has `fetchpriority="high"`. Don't add more high-priority images; they compete with each other.

### JavaScript (`js/script.js`)
- Plain JavaScript (ES2020), no libraries. jQuery, Owl Carousel and WOW.js were removed. It handles:
  - the sticky header and scroll-to-top button;
  - the language dropdown;
  - the mobile menu (built at runtime by cloning the desktop nav);
  - smooth in-page scrolling;
  - the testimonial carousel;
  - the reveal-on-scroll animations of `.wow` elements (`data-wow-delay` / `data-wow-duration` still work).
- UI strings for each language are in the `STRINGS` object, chosen by `<html lang>`. Add new text in all three languages.
- Carousel: native CSS scroll-snap; the slides are rotated with CSS `order` to loop. It autoplays every 5 s and pauses on hover, on focus and with reduced motion. The Catalan page has only 2 testimonials, so on phones it can only be swiped forward (the arrow buttons still wrap). Looping needs at least 3 slides.
- The page works without JavaScript: everything is visible and the carousel can be scrolled.

### Headings and accessibility
- The outline is `h1` (hero) → `h2` per section → `h3` for items inside a section (the "How it works" steps, the testimonial names). Don't skip levels. Use `<p class="feature-text">` for short labels that aren't headings, as the feature boxes do.
- A link's or button's `aria-label` must start with its visible text (e.g. visible "ES" → `aria-label="ES, idioma: español"`).
- Open items, not yet fixed because they change the design:
  - the language-dropdown options are `#7c7b7b` on white (4.22:1 contrast, below the 4.5:1 minimum);
  - the auto-playing carousel has no visible pause button (WCAG 2.2.2).

### Cloudflare-specific
- Cloudflare's **Email Address Obfuscation** (dashboard → Scrape Shield) injects `/cdn-cgi/scripts/.../email-decode.min.js` into every page. Lighthouse flags it ("Use efficient cache lifetimes"). Turning the feature off removes the request but exposes the email address to scrapers.
- Do not add a `package.json` at the repository root. The build tooling lives in `tools/` so that Cloudflare never starts installing dependencies when deploying the site root.

## Checking performance

[PageSpeed Insights](https://pagespeed.web.dev/) runs Lighthouse on Google's servers against the live site. To measure locally, or before deploying, run Lighthouse yourself (Google Chrome must be installed) while `npx serve .` is running:

```sh
npx lighthouse http://localhost:3000/ --view                     # mobile
npx lighthouse http://localhost:3000/ --preset=desktop --view    # desktop
```

Scores vary from run to run, so compare medians of a few runs. At the last check (2026-11-24) every page scored 100 for Performance, Accessibility, Best Practices and SEO, on mobile and desktop. "Render-blocking requests" for `main.min.css` stays flagged on purpose: inlining the critical CSS was measured and made mobile LCP about 0.3 s slower.
