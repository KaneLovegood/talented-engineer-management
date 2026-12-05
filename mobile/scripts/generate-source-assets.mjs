import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(mobileRoot, '..');
const sourceSvgPath = path.join(repoRoot, 'frontend', 'public', 'iuh.svg');
const assetsDir = path.join(mobileRoot, 'assets');

function parseSourceSvg(svgText) {
  const viewBoxMatch = svgText.match(/viewBox="([^"]+)"/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '174 155 230 269';
  const [, , vbWidthRaw, vbHeightRaw] = viewBox.trim().split(/\s+/).map(Number);
  const innerMatch = svgText.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  if (!innerMatch) {
    throw new Error(`Could not parse SVG inner body from ${sourceSvgPath}`);
  }

  return {
    viewBox,
    aspectRatio: (vbWidthRaw || 230) / (vbHeightRaw || 269),
    inner: innerMatch[1],
  };
}

function buildCenteredLogoGroup(svgMeta, canvasSize, maxLogoBox) {
  const logoHeight = svgMeta.aspectRatio >= 1 ? maxLogoBox / svgMeta.aspectRatio : maxLogoBox;
  const logoWidth = logoHeight * svgMeta.aspectRatio;
  const x = (canvasSize - logoWidth) / 2;
  const y = (canvasSize - logoHeight) / 2;

  return `<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${logoWidth.toFixed(2)}" height="${logoHeight.toFixed(2)}" viewBox="${svgMeta.viewBox}">${svgMeta.inner}</svg>`;
}

function renderSvgToPng(svgString, size) {
  const renderer = new Resvg(svgString, {
    fitTo: { mode: 'width', value: size },
  });
  return renderer.render().asPng();
}

async function main() {
  const rawSvg = await readFile(sourceSvgPath, 'utf8');
  const svgMeta = parseSourceSvg(rawSvg);

  await mkdir(assetsDir, { recursive: true });

  const iconOnlySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#ffffff" />
  ${buildCenteredLogoGroup(svgMeta, 1024, 680)}
</svg>`;

  const iconForegroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${buildCenteredLogoGroup(svgMeta, 1024, 540)}
</svg>`;

  const iconBackgroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#ffffff" />
</svg>`;

  const splashLightSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <rect width="2732" height="2732" fill="#ffffff" />
  ${buildCenteredLogoGroup(svgMeta, 2732, 620)}
</svg>`;

  const badgeSize = 760;
  const badgeOrigin = (2732 - badgeSize) / 2;
  const splashDarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <rect width="2732" height="2732" fill="#0f172a" />
  <rect x="${badgeOrigin}" y="${badgeOrigin}" width="${badgeSize}" height="${badgeSize}" rx="152" fill="#ffffff" />
  ${buildCenteredLogoGroup(svgMeta, 2732, 520)}
</svg>`;

  await Promise.all([
    writeFile(path.join(assetsDir, 'icon-only.png'), renderSvgToPng(iconOnlySvg, 1024)),
    writeFile(path.join(assetsDir, 'icon-foreground.png'), renderSvgToPng(iconForegroundSvg, 1024)),
    writeFile(path.join(assetsDir, 'icon-background.png'), renderSvgToPng(iconBackgroundSvg, 1024)),
    writeFile(path.join(assetsDir, 'splash.png'), renderSvgToPng(splashLightSvg, 2732)),
    writeFile(path.join(assetsDir, 'splash-dark.png'), renderSvgToPng(splashDarkSvg, 2732)),
  ]);

  console.log('Generated Capacitor source assets in mobile/assets/');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
