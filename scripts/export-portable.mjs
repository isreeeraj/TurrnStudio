import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'turrn-studio-html');

const HTML_PAGES = [
  'index.html',
  'work-aura.html',
  'work-form.html',
  'work-afterimage.html',
  'work-forma.html',
];

const ROUTE_MAP = new Map([
  ['/work/aura', './work-aura.html'],
  ['/work/aura/', './work-aura.html'],
  ['/work/form', './work-form.html'],
  ['/work/form/', './work-form.html'],
  ['/work/afterimage', './work-afterimage.html'],
  ['/work/afterimage/', './work-afterimage.html'],
  ['/work/forma', './work-forma.html'],
  ['/work/forma/', './work-forma.html'],
  ['/', './index.html'],
]);

function rewriteHtmlForFileProtocol(html) {
  let result = html;

  // Rewrite root-relative asset attributes (css, js, images, fonts)
  result = result.replace(
    /(\b(?:href|src|content)=["'])\/((?:css|js|images|fonts)\/[^"']+)(["'])/g,
    '$1./$2$3',
  );

  // Rewrite home hash anchors like href="/#work" -> href="./index.html#work"
  result = result.replace(
    /(\bhref=["'])\/#([^"']+)(["'])/g,
    '$1./index.html#$2$3',
  );

  // Rewrite clean page routes like href="/work/aura" or href="/"
  result = result.replace(/(\bhref=["'])([^"']+)(["'])/g, (full, pre, url, post) => {
    const mapped = ROUTE_MAP.get(url);
    return mapped ? `${pre}${mapped}${post}` : full;
  });

  return result;
}

function rewriteCssForFileProtocol(css) {
  return css
    .replace(/url\((["']?)\/(fonts\/[^)"']+)(["']?)\)/g, 'url($1../$2$3)')
    .replace(/url\((["']?)\/(images\/[^)"']+)(["']?)\)/g, 'url($1../$2$3)');
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, {recursive: true});
  fs.cpSync(src, dest, {recursive: true, force: true});
}

function buildPortableHtml() {
  fs.rmSync(OUT_DIR, {recursive: true, force: true});
  fs.mkdirSync(path.join(OUT_DIR, 'css'), {recursive: true});

  // 1. Copy & rewrite HTML pages
  for (const page of HTML_PAGES) {
    const srcPath = path.join(ROOT, page);
    if (!fs.existsSync(srcPath)) continue;
    const raw = fs.readFileSync(srcPath, 'utf8');
    const rewritten = rewriteHtmlForFileProtocol(raw);
    fs.writeFileSync(path.join(OUT_DIR, page), rewritten, 'utf8');
  }

  // 2. Copy & rewrite CSS files
  for (const cssFile of ['main.css', 'turrn.css']) {
    const srcPath = path.join(ROOT, 'public', 'css', cssFile);
    if (!fs.existsSync(srcPath)) continue;
    const raw = fs.readFileSync(srcPath, 'utf8');
    const rewritten = rewriteCssForFileProtocol(raw);
    fs.writeFileSync(path.join(OUT_DIR, 'css', cssFile), rewritten, 'utf8');
  }

  // 3. Copy JS, Fonts, and active Turrn Studio image folders
  copyDir(path.join(ROOT, 'public', 'js'), path.join(OUT_DIR, 'js'));
  copyDir(path.join(ROOT, 'public', 'fonts'), path.join(OUT_DIR, 'fonts'));
  for (const imgSubdir of ['brand', 'favicons', 'icons', 'turrn']) {
    copyDir(
      path.join(ROOT, 'public', 'images', imgSubdir),
      path.join(OUT_DIR, 'images', imgSubdir),
    );
  }

  // 4. Write simple instructions file
  fs.writeFileSync(
    path.join(OUT_DIR, 'README.txt'),
    [
      'TURRN STUDIO — Portable Static HTML Package',
      '===========================================',
      '',
      'How to view on your PC without any local server:',
      '1. Keep all files and folders (css, js, images, fonts, and .html files) together inside this folder.',
      '2. Double-click "index.html" to open the full website directly in Chrome, Edge, Firefox, or Safari.',
      '',
      'Note: An internet connection loads the Clash Display and Plus Jakarta Sans web fonts;',
      'all images, animations, and Selected Works pages load directly from this local folder.',
      '',
    ].join('\n'),
    'utf8',
  );

  console.log(`Portable HTML site exported to: ${OUT_DIR}`);
}

buildPortableHtml();
