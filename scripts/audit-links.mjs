// ==============================================================================
// ATELIER WOMEN — Complete Internal Link & Route Audit Script
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve(process.cwd(), 'src');
const appDir = path.resolve(srcDir, 'app');

// 1. Collect all Next.js App Router route patterns from filesystem
const routePatterns = [];

function scanAppRoutes(dir, currentRoute = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (entry.name.startsWith('(') && entry.name.endsWith(')')) {
        // Route group — does not contribute to path
        scanAppRoutes(path.join(dir, entry.name), currentRoute);
      } else {
        const seg = entry.name;
        const nextRoute = currentRoute === '' ? `/${seg}` : `${currentRoute}/${seg}`;
        scanAppRoutes(path.join(dir, entry.name), nextRoute);
      }
    } else if (entry.name === 'page.tsx' || entry.name === 'page.jsx' || entry.name === 'page.ts' || entry.name === 'page.js') {
      routePatterns.push(currentRoute === '' ? '/' : currentRoute);
    }
  }
}

scanAppRoutes(appDir);
console.log(`Found ${routePatterns.length} existing Next.js page routes in src/app:`);
routePatterns.sort();

// 2. Scan all files in src/ for referenced URLs (Link, a href, router.push, router.replace, redirect)
const referencedUrls = new Map();

function scanSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanSourceFiles(fullPath);
    } else if (/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/');

      // Match href="..." or href='...'
      const hrefRegex = /href\s*=\s*["']([^"'#?]+)["']/g;
      let m;
      while ((m = hrefRegex.exec(content)) !== null) {
        const url = m[1];
        if (url.startsWith('/') && !url.startsWith('//')) {
          if (!referencedUrls.has(url)) referencedUrls.set(url, new Set());
          referencedUrls.get(url).add(relPath);
        }
      }

      // Match router.push("..."), router.replace("..."), redirect("...")
      const navRegex = /(?:router\.(?:push|replace)|redirect)\s*\(\s*["']([^"'#?]+)["']/g;
      while ((m = navRegex.exec(content)) !== null) {
        const url = m[1];
        if (url.startsWith('/') && !url.startsWith('//')) {
          if (!referencedUrls.has(url)) referencedUrls.set(url, new Set());
          referencedUrls.get(url).add(relPath);
        }
      }
    }
  }
}

scanSourceFiles(srcDir);

// 3. Match referenced URLs against routes
function matchRoute(url) {
  if (routePatterns.includes(url)) return { matched: true, pattern: url };

  // Match dynamic routes like /products/[slug], /category/[slug], etc.
  for (const pattern of routePatterns) {
    if (pattern.includes('[')) {
      const regexPattern = '^' + pattern
        .replace(/\[\.\.\.([^\]]+)\]/g, '(.+)')
        .replace(/\[([^\]]+)\]/g, '([^/]+)') + '$';
      const regex = new RegExp(regexPattern);
      if (regex.test(url)) {
        return { matched: true, pattern };
      }
    }
  }

  return { matched: false };
}

console.log(`\nFound ${referencedUrls.size} unique internal URLs referenced in src/:\n`);

const missingRoutes = [];
const verifiedRoutes = [];

for (const [url, sources] of referencedUrls.entries()) {
  const result = matchRoute(url);
  const srcList = Array.from(sources).slice(0, 3).join(', ');
  if (result.matched) {
    verifiedRoutes.push({ url, pattern: result.pattern, sources: srcList });
  } else {
    missingRoutes.push({ url, sources: srcList });
  }
}

console.log('--- MISSING / 404 ROUTES (Referenced in code but no page exists) ---');
if (missingRoutes.length === 0) {
  console.log('Zero missing routes!');
} else {
  missingRoutes.forEach(r => {
    console.log(`  ❌ ${r.url} (Referenced in: ${r.sources})`);
  });
}

console.log(`\nSummary: ${verifiedRoutes.length} verified routes, ${missingRoutes.length} MISSING/BROKEN routes.`);
