// Renders app icons and iOS splash screens from one SVG mark using Playwright.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const mark = `<g fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
  <path d="M136 396V276a32 32 0 0 1 32-32h176a32 32 0 0 1 32 32v120"/>
  <path d="M108 396h296"/>
  <path d="M136 310c20 0 20 26 40 26s20-26 40-26 20 26 40 26 20-26 40-26 20 26 40 26 20-26 40-26"/>
  <path d="M256 244v-60"/></g>
  <path d="M256 92c24 30 34 46 34 60a34 34 0 0 1-68 0c0-14 10-30 34-60z" fill="#ffd27a"/>`;

const icon = ({ radius = 112, scale = 1 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#108576"/><stop offset="1" stop-color="#08514d"/></linearGradient></defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -250)">${mark}</g></svg>`;

mkdirSync('public/icons', { recursive: true });
mkdirSync('public/splash', { recursive: true });
writeFileSync('public/icons/favicon.svg', icon());

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(path, width, height, html) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}svg{display:block}</style>${html}`);
  await page.screenshot({ path, omitBackground: true });
}
const sized = (svg, s) => svg.replace('<svg ', `<svg width="${s}" height="${s}" `);
for (const s of [192, 512]) await shot(`public/icons/icon-${s}.png`, s, s, sized(icon(), s));
await shot('public/icons/maskable-512.png', 512, 512, sized(icon({ radius: 0, scale: 0.78 }), 512));
await shot('public/icons/apple-touch-icon.png', 180, 180, sized(icon({ radius: 0, scale: 0.92 }), 180));

// iOS needs one exact-size launch image per screen. [css width, css height, pixel ratio]
const screens = [
  [375, 667, 2], [414, 896, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 3],
  [428, 926, 3], [430, 932, 3], [440, 956, 3], [744, 1133, 2], [810, 1080, 2], [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2],
];
const links = [];
for (const [w, h, r] of screens) {
  for (const [mode, bg] of [['light', '#f4f6f5'], ['dark', '#0d1215']]) {
    const file = `splash/${w * r}x${h * r}-${mode}.png`;
    const s = Math.round(w * r * 0.26);
    await shot(`public/${file}`, w * r, h * r, `<body style="background:${bg};display:grid;place-items:center">${sized(icon(), s)}</body>`);
    links.push(`    <link rel="apple-touch-startup-image" href="./${file}" media="screen and (prefers-color-scheme: ${mode}) and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" />`);
  }
}
await browser.close();

const { readFileSync } = await import('node:fs');
const html = readFileSync('index.html', 'utf8').replace(/<!-- splash -->[\s\S]*<!-- \/splash -->/, `<!-- splash -->\n${links.join('\n')}\n    <!-- /splash -->`);
writeFileSync('index.html', html);
