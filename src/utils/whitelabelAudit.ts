import fs from 'node:fs';
import path from 'node:path';

export interface AuditIssue {
  file: string;
  rule: string;
  detail: string;
}

const PROHIBITED_HTML_PATTERNS: Array<{name: string; regex: RegExp}> = [
  {name: 'webflow-cdn', regex: /cdn\.prod\.website-files\.com/i},
  {name: 'cloudfront-cdn', regex: /d3e54v103j8qbb\.cloudfront\.net/i},
  {name: 'webflow-domain', regex: /webflow\.io|webflow\.com/i},
  {name: 'webflow-generator', regex: /content=["']Webflow["']\s+name=["']generator["']/i},
  {name: 'webflow-badge', regex: /w-webflow-badge|Made in Webflow/i},
  {name: 'powered-by-webflow', regex: /Powered by Webflow/i},
  {name: 'original-author', regex: /kahade/i},
  {name: 'review-bridge', regex: /__WF_REVIEW_BRIDGE|createsomething\.workers\.dev/i},
  {name: 'last-published-comment', regex: /Last Published:/i},
  {name: 'legacy-stacker-brand', regex: /stacker\s+studio|mail@stacker\.com|\bstacker\b/i},
  {
    name: 'legacy-fake-clients',
    regex:
      /nova\s+fintech|verde\s+roastery|aether\s+audio|northline\s+studio|michael\s+reyes|james\s+whitfield|sarah\s+bennett|amara\s+osei|david\s+okafor|ethan\s+park|natalie\s+cruz|laura\s+chen/i,
  },
  {name: 'disallowed-fonts', regex: /IBM\s*\+?\s*Plex\s*\+?\s*Mono|\bsatoshi\b/i},
  {name: 'disallowed-configurator-or-panel', regex: /turrn-forma-configurator|turrn-concept-modal|playground-controls|turrn-lab-modal/i},
];

const PROHIBITED_ASSET_PATTERNS: Array<{name: string; regex: RegExp}> = [
  {name: 'webflow-cdn', regex: /cdn\.prod\.website-files\.com/i},
  {name: 'webflow-badge', regex: /w-webflow-badge|Made in Webflow/i},
  {name: 'webflow-brand-url', regex: /webflow\.com/i},
  {name: 'disallowed-fonts', regex: /IBM\s+Plex\s+Mono|\bSatoshi\b/i},
  {name: 'disallowed-configurator-or-panel', regex: /forma-configurator|playground-controls|turrn-concept-modal|turrn-lab-modal/i},
];

export function extractLocalRefsFromHtml(html: string): string[] {
  const refs = new Set<string>();
  const attrRegex = /(?:src|href|content)=["'](\/(?:css|js|images|fonts)\/[^"'\s]+)["']/g;
  for (const match of html.matchAll(attrRegex)) {
    refs.add(match[1]);
  }
  const srcsetRegex = /srcset=["']([^"']+)["']/g;
  for (const match of html.matchAll(srcsetRegex)) {
    for (const part of match[1].split(',')) {
      const candidate = part.trim().split(/\s+/)[0];
      if (candidate.startsWith('/')) {
        refs.add(candidate);
      }
    }
  }
  return [...refs];
}

export function extractLocalRefsFromCss(css: string): string[] {
  const refs = new Set<string>();
  const urlRegex = /url\(["']?(\/(?:images|fonts)\/[^)"']+)["']?\)/g;
  for (const match of css.matchAll(urlRegex)) {
    refs.add(match[1]);
  }
  return [...refs];
}

export function extractScriptSrcs(html: string): string[] {
  const scripts: string[] = [];
  const regex = /<script\s+[^>]*src=["']([^"']+)["']/gi;
  for (const match of html.matchAll(regex)) {
    scripts.push(match[1]);
  }
  return scripts;
}

export function extractAnchorTargets(html: string): {ids: Set<string>; hashLinks: string[]} {
  const ids = new Set<string>();
  for (const match of html.matchAll(/\sid=["']([^"']+)["']/g)) {
    ids.add(match[1]);
  }
  const hashLinks: string[] = [];
  for (const match of html.matchAll(/\shref=["']#([a-zA-Z0-9_-]+)["']/g)) {
    hashLinks.push(match[1]);
  }
  return {ids, hashLinks};
}

export function auditWhiteLabelSite(rootDir: string): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const htmlPages = [
    'index.html',
    'style-guide.html',
    'licenses.html',
    'changelog.html',
    'work-aura.html',
    'work-form.html',
    'work-afterimage.html',
    'work-forma.html',
  ];

  for (const page of htmlPages) {
    const filePath = path.join(rootDir, page);
    if (!fs.existsSync(filePath)) {
      issues.push({file: page, rule: 'file-exists', detail: 'Missing HTML page'});
      continue;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of PROHIBITED_HTML_PATTERNS) {
      if (pattern.regex.test(content)) {
        issues.push({file: page, rule: pattern.name, detail: `Matched ${pattern.regex}`});
      }
    }
    for (const ref of extractLocalRefsFromHtml(content)) {
      const assetFile = path.join(rootDir, 'public', ref);
      if (!fs.existsSync(assetFile) || fs.statSync(assetFile).size === 0) {
        issues.push({file: page, rule: 'local-asset-exists', detail: `Missing or empty asset ${ref}`});
      }
    }
  }

  const metadataPath = path.join(rootDir, 'metadata.json');
  if (fs.existsSync(metadataPath)) {
    const metadataContent = fs.readFileSync(metadataPath, 'utf8');
    if (/stacker/i.test(metadataContent)) {
      issues.push({file: 'metadata.json', rule: 'legacy-stacker-brand', detail: 'Found legacy Stacker brand in metadata.json'});
    }
  }

  const assetFiles = [
    'public/css/main.css',
    'public/css/turrn.css',
    'public/js/runtime.js',
    'public/js/interactions-home.js',
    'public/js/interactions-pages.js',
    'public/js/turrn-interactive.js',
  ];

  for (const rel of assetFiles) {
    const filePath = path.join(rootDir, rel);
    if (!fs.existsSync(filePath)) {
      issues.push({file: rel, rule: 'file-exists', detail: 'Missing asset bundle'});
      continue;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of PROHIBITED_ASSET_PATTERNS) {
      if (pattern.regex.test(content)) {
        issues.push({file: rel, rule: pattern.name, detail: `Matched ${pattern.regex}`});
      }
    }
    if (rel.endsWith('.css')) {
      for (const ref of extractLocalRefsFromCss(content)) {
        const assetFile = path.join(rootDir, 'public', ref);
        if (!fs.existsSync(assetFile) || fs.statSync(assetFile).size === 0) {
          issues.push({file: rel, rule: 'local-css-asset-exists', detail: `Missing or empty CSS asset ${ref}`});
        }
      }
    }
  }

  return issues;
}
