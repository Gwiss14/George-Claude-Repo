// Packs dist-single/ into one HTML page.
//   dist-single/rooftop-shootout.html  the complete page, as published
//   dist-single/wrapped.html           the same file under the name the tests use
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const dir = new URL('../dist-single/', import.meta.url).pathname;
const asset = (re) => readFileSync(dir + 'assets/' + readdirSync(dir + 'assets').find((f) => re.test(f)), 'utf8');
const html = readFileSync(dir + 'index.html', 'utf8');
const js = asset(/^index-.*\.js$/).replaceAll('</script', '<\\/script');
const css = asset(/\.css$/);
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).trim();
const page = `<title>Rooftop Shootout</title>
<meta name="theme-color" content="#2b2a5e">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bangers&display=swap">
<style>${css}</style>
${body}
<script type="module">${js}</script>
`;
const search = `<meta name="claude:search" content="A first-person zombie wave shooter played in the browser. You play Juno, a gentleman in a bowler hat, buying and upgrading twelve guns on rooftops, graveyards and city streets, with boss waves, perks, skins, six maps and five modes, one of them against robots that shoot back. Bold comic-book look.">\n`;
// the same skeleton the artifact service used to add, so the page behaves exactly as before; this file is what gets published
const shell = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n`;
const full = shell + page.replace('</title>\n', '</title>\n' + search) + '\n</body></html>';
writeFileSync(dir + 'rooftop-shootout.html', full);
writeFileSync(dir + 'wrapped.html', full);
console.log(`rooftop-shootout.html: ${(full.length / 1e6).toFixed(2)} MB`);
