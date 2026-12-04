// Writes /privacy and /terms as plain HTML pages (no JavaScript needed), so app-store reviewers, search engines and
// simple link checkers see the full text. Same text as the in-portal pages (screens/Legal.tsx). Runs after vite build.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { Privacy, Terms } from '../src/screens/Legal';

const css = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8');
const logo = '<svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="none" stroke="#AE7B36" stroke-width="1.6"/><path d="M17 5.5 L20 17 L17 28.5 L14 17 Z" fill="#AE7B36"/><path d="M17 5.5 L20 17 L14 17 Z" fill="#142B3A"/></svg>';

function page(title: string, body: string) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Source+Serif+4:opsz,wght@8..60,600&display=swap" rel="stylesheet" />
<style>${css}</style>
</head>
<body>
<div class="page">
<header class="top"><a class="wordmark" href="/" style="color:inherit;text-decoration:none">${logo}<span>Waypoint for Businesses</span></a></header>
${body}
<footer class="foot"><a href="/privacy">Privacy policy</a><a href="/terms">Terms of service</a><a href="/delete-account">Delete your account</a></footer>
</div>
</body>
</html>
`;
}

for (const [dir, title, El] of [['privacy', 'Waypoint Privacy Policy', Privacy], ['terms', 'Waypoint Terms of Service', Terms]] as const) {
  mkdirSync(`dist/${dir}`, { recursive: true });
  writeFileSync(`dist/${dir}/index.html`, page(title, renderToStaticMarkup(<El />)));
  console.log(`wrote dist/${dir}/index.html`);
}
