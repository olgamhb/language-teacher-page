#!/usr/bin/env node
// Build step for letstalkbcn.com. Run from the repo root:
//   npm --prefix tools ci && npm --prefix tools run build
// (the tooling lives in tools/ so the site root has no package.json: Cloudflare Pages serves the
// repo root as-is and must not start installing dependencies there).
//
// 1. css/main.css -> css/main.min.css and js/script.js -> js/script.min.js (hand-edited sources,
//    minified with esbuild). The pages load only the .min files.
// 2. Stamps ?v=<content hash> on the css/main.min.css and js/script.min.js references in every page, so
//    browsers fetch the new file after a change (_headers caches /css and /js for 7 days).
// Re-running is safe: the output depends only on the inputs.
//
// esbuild rather than Lightning CSS: Lightning CSS stores numbers as 32-bit floats (58.333333% of the
// Bootstrap grid becomes 58.3333%, moving columns by 1/64px) and rewrites translate3d() to translate(),
// which drops layer promotion. esbuild only removes whitespace/comments and shortens values; the
// computed styles of every element are identical to main.css.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = (p) => path.join(root, p);
const PAGES = ['index.html', 'index-ca.html', 'index-en.html', '404.html'];
const VERSIONED = ['css/main.min.css', 'js/script.min.js'];

// 1. Minify CSS.
const source = fs.readFileSync(file('css/main.css'), 'utf8');

// Minification drops comments, so keep the third-party copyright/licence lines from the
// section headers of main.css in a /*! */ banner.
const notices = [...source.matchAll(/^\s*\*\s*(\(c\).*Licen[sc]e.*)$/gim)].map((m) => m[1].trim());
const banner = `/*! main.min.css: generated from main.css by tools/build.mjs, do not edit.\n${notices.map((n) => ` * ${n}`).join('\n')}\n */\n`;

// No `target`: nothing is lowered or prefixed, the output keeps the syntax main.css uses.
const { code, warnings } = await transform(source, { loader: 'css', minify: true, sourcefile: 'main.css' });
for (const w of warnings) console.warn(`main.css:${w.location?.line ?? '?'}: ${w.text}`);

const css = banner + code;
fs.writeFileSync(file('css/main.min.css'), css);
console.log(`css/main.min.css  ${css.length} bytes (main.css ${source.length} bytes)`);

// 1b. Minify JS. No `target`: the ES2020 syntax of script.js is kept as is, only whitespace,
// comments and local names shrink.
const jsSource = fs.readFileSync(file('js/script.js'), 'utf8');
const js = await transform(jsSource, { loader: 'js', minify: true, sourcefile: 'script.js', legalComments: 'none' });
for (const w of js.warnings) console.warn(`script.js:${w.location?.line ?? '?'}: ${w.text}`);
const jsOut = `/*! script.min.js: generated from script.js by tools/build.mjs, do not edit. */\n${js.code}`;
fs.writeFileSync(file('js/script.min.js'), jsOut);
console.log(`js/script.min.js  ${jsOut.length} bytes (script.js ${jsSource.length} bytes)`);

// 2. Cache-busting: ?v=<first 10 hex chars of the file's SHA-256>.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const versions = VERSIONED.filter((p) => fs.existsSync(file(p))).map((p) => ({
	pattern: new RegExp(`(${escape(p)})\\?v=[\\w.-]+`, 'g'),
	hash: crypto.createHash('sha256').update(fs.readFileSync(file(p))).digest('hex').slice(0, 10),
	path: p,
}));
for (const page of PAGES) {
	const before = fs.readFileSync(file(page), 'utf8');
	let html = before;
	for (const v of versions) html = html.replace(v.pattern, `$1?v=${v.hash}`);
	if (html !== before) {
		fs.writeFileSync(file(page), html);
		console.log(`${page}  versions updated`);
	}
}
for (const v of versions) console.log(`${v.path}?v=${v.hash}`);
