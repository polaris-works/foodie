// Writes prototype/<page>.html from markup captured in the live app (the JSON string that `agent-browser eval` prints).
// Usage: agent-browser eval "<expression>" | node prototype/page.mjs <page> "<title>"
import { readFileSync, writeFileSync } from 'node:fs';

const [page, title] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(page ?? '') || !title) {
  console.error('usage: node prototype/page.mjs <page> "<title>" < captured.json');
  process.exit(2);
}
const input = readFileSync(0, 'utf8').trim();
const markup = input.startsWith('"') ? JSON.parse(input) : input;
const today = new Date().toISOString().slice(0, 10);

writeFileSync(new URL(`${page}.html`, import.meta.url), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Foodie prototype · ${title}</title>
<link rel="stylesheet" href="/vendor/design-system/design-system.css">
<link rel="stylesheet" href="css/styles.css">
<script src="mock.js" defer></script>
<script src="app.js" defer></script>
</head>
<body>
<!-- Seeded from the live app (npm run serve) on ${today}. This page is now the design source: edit it here. -->
${markup.replace(/></g, '>\n<')}
</body>
</html>
`);
console.log(`prototype/${page}.html`);
