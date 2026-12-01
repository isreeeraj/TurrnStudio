import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  auditWhiteLabelSite,
  extractAnchorTargets,
  extractLocalRefsFromCss,
  extractLocalRefsFromHtml,
  extractScriptSrcs,
} from './whitelabelAudit';

const ROOT = process.cwd();

test('zero white-label or missing local asset issues across all pages and bundles', () => {
  const issues = auditWhiteLabelSite(ROOT);
  assert.deepEqual(issues, []);
});

test('home page preserves exact script load order including GSAP Observer and Turrn interactive runtime', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.deepEqual(extractScriptSrcs(html), [
    '/js/vendor/jquery-3.5.1.min.js',
    '/js/runtime.js',
    '/js/interactions-home.js',
    '/js/vendor/gsap.min.js',
    '/js/vendor/SplitText.min.js',
    '/js/vendor/ScrollTrigger.min.js',
    '/js/vendor/Observer.min.js',
    '/js/turrn-interactive.js',
  ]);
});

test('subpages and dedicated work pages preserve exact script load order', () => {
  for (const page of [
    'style-guide.html',
    'licenses.html',
    'changelog.html',
    'work-aura.html',
    'work-form.html',
    'work-afterimage.html',
    'work-forma.html',
  ]) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    assert.deepEqual(extractScriptSrcs(html), [
      '/js/vendor/jquery-3.5.1.min.js',
      '/js/runtime.js',
      '/js/interactions-pages.js',
      '/js/vendor/gsap.min.js',
      '/js/vendor/SplitText.min.js',
      '/js/vendor/ScrollTrigger.min.js',
      '/js/turrn-interactive.js',
    ]);
  }
});

test('all in-page hash anchors on index.html point to valid section IDs', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const {ids, hashLinks} = extractAnchorTargets(html);
  assert.ok(hashLinks.length > 0, 'Expected in-page hash links on index.html');
  for (const target of hashLinks) {
    assert.ok(ids.has(target), `Missing target element #${target} on index.html`);
  }
});

test('main.css and turrn.css reference local fonts and Turrn Studio imagery', () => {
  const mainCss = fs.readFileSync(path.join(ROOT, 'public/css/main.css'), 'utf8');
  const turrnCss = fs.readFileSync(path.join(ROOT, 'public/css/turrn.css'), 'utf8');
  const mainRefs = extractLocalRefsFromCss(mainCss);
  const turrnRefs = extractLocalRefsFromCss(turrnCss);
  assert.ok(mainRefs.includes('/fonts/GeneralSans-Regular.otf'));
  assert.ok(mainRefs.includes('/fonts/GeneralSans-Medium.otf'));
  assert.ok(mainRefs.includes('/images/turrn/hero-1.jpg'));
  assert.ok(mainRefs.includes('/images/turrn/service-1.jpg'));
  assert.ok(mainRefs.includes('/images/turrn/process-1.jpg'));
  assert.ok(turrnRefs.includes('/images/turrn/service-5.jpg'));
  assert.ok(turrnRefs.includes('/images/turrn/service-6.jpg'));
});

test('extractLocalRefsFromHtml discovers Turrn Studio CSS, og:image, and social SVG icons', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = extractLocalRefsFromHtml(html);
  assert.ok(refs.includes('/css/main.css'));
  assert.ok(refs.includes('/css/turrn.css'));
  assert.ok(refs.includes('/images/turrn/og-home.jpg'));
  assert.ok(refs.includes('/images/icons/social-behance.svg'));
  assert.ok(refs.includes('/images/icons/social-x.svg'));
});
