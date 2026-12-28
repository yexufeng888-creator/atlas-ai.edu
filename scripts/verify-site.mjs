#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = path.resolve(import.meta.dirname, '..');
const errors = [];

function walk(dir, predicate) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === '.venv') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full, predicate));
        else if (predicate(full)) out.push(full);
    }
    return out;
}

// 1. JS / MJS syntax check
const jsFiles = walk(path.join(rootDir, 'assets/js'), (f) => /\.(js|mjs)$/.test(f))
    .concat(walk(path.join(rootDir, 'supabase/functions'), (f) => /\.(js|mjs)$/.test(f)));

for (const file of jsFiles) {
    try {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (err) {
        errors.push(`JS syntax check failed: ${path.relative(rootDir, file)}\n${err.stderr?.toString() || err.message}`);
    }
}

// 2. Verify Universal Links AASA JSON
const aasaPath = path.join(rootDir, '.well-known/apple-app-site-association');
if (!fs.existsSync(aasaPath)) {
    errors.push('Missing .well-known/apple-app-site-association');
} else {
    try {
        const parsed = JSON.parse(fs.readFileSync(aasaPath, 'utf8'));
        const appIDs = parsed?.applinks?.details?.[0]?.appIDs || [];
        const paths = (parsed?.applinks?.details?.[0]?.components || []).map((c) => c['/']);
        if (!appIDs.includes('ZRWP64AFB4.com.yexufeng.atlasai')) {
            errors.push('AASA missing ZRWP64AFB4.com.yexufeng.atlasai');
        }
        for (const requiredPath of ['/home.html', '/ask.html', '/account.html', '/benchmarks.html']) {
            if (!paths.includes(requiredPath)) {
                errors.push(`AASA missing route: ${requiredPath}`);
            }
        }
    } catch (err) {
        errors.push(`Invalid AASA JSON: ${err.message}`);
    }
}

// 3. Verify macOS release manifest, DMG binary integrity, and SHA256SUMS.txt
let latestDmgRel = '';
let latestDmgSize = '';
const latestJsonPath = path.join(rootDir, 'assets/downloads/latest.json');
if (!fs.existsSync(latestJsonPath)) {
    errors.push('Missing assets/downloads/latest.json');
} else {
    try {
        const manifest = JSON.parse(fs.readFileSync(latestJsonPath, 'utf8'));
        latestDmgRel = manifest?.macos?.relative_path || '';
        const dmgAbs = path.join(rootDir, latestDmgRel);
        if (!latestDmgRel || !fs.existsSync(dmgAbs)) {
            errors.push(`latest.json points to missing DMG: ${latestDmgRel}`);
        } else {
            const actualBytes = fs.statSync(dmgAbs).size;
            latestDmgSize = (actualBytes / 1_000_000).toFixed(1) + ' MB';
            if (manifest.macos.size_label !== latestDmgSize) {
                errors.push('latest.json size_label does not match the DMG size');
            }
            if (actualBytes !== manifest.macos.size_bytes) {
                errors.push(`DMG size mismatch: disk=${actualBytes}, manifest=${manifest.macos.size_bytes}`);
            }
            const actualSha = crypto.createHash('sha256').update(fs.readFileSync(dmgAbs)).digest('hex');
            if (actualSha !== manifest.macos.sha256) {
                errors.push(`DMG SHA-256 mismatch: disk=${actualSha}, manifest=${manifest.macos.sha256}`);
            }
            const sumsPath = path.join(rootDir, 'assets/downloads/SHA256SUMS.txt');
            if (!fs.existsSync(sumsPath) || !fs.readFileSync(sumsPath, 'utf8').includes(actualSha)) {
                errors.push('SHA256SUMS.txt missing matching SHA-256 digest');
            }
        }
    } catch (err) {
        errors.push(`Invalid latest.json: ${err.message}`);
    }
}

// 4. Verify sitemap.xml includes required pages and every listed URL file exists
const sitemapPath = path.join(rootDir, 'sitemap.xml');
const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
const locs = Array.from(sitemapXml.matchAll(/<loc>https:\/\/wwwatlasai\.com\/([^<]*)<\/loc>/g), (m) => m[1]);
for (const expectedLoc of ['benchmarks.html', 'account.html', 'download.html', 'developers.html', 'api.html']) {
    if (!locs.includes(expectedLoc)) {
        errors.push(`sitemap.xml does not include ${expectedLoc}`);
    }
}
for (const rel of locs) {
    const target = rel === '' ? 'index.html' : rel;
    if (!fs.existsSync(path.join(rootDir, target))) {
        errors.push(`sitemap.xml references missing file: ${target}`);
    }
}

// 5. Verify internal HTML page references & assets across all active pages
const htmlPages = fs.readdirSync(rootDir).filter((f) => f.endsWith('.html') && !/^(test|debug|index-old-)-?/.test(f));
for (const page of htmlPages) {
    const html = fs.readFileSync(path.join(rootDir, page), 'utf8');
    if (html.includes('api.example.invalid')) {
        errors.push(`${page} still contains placeholder api.example.invalid`);
    }
    if (/href=["']\s*javascript:/i.test(html)) {
        errors.push(`${page} contains disallowed javascript: href`);
    }
    const blankTargets = Array.from(html.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/gi), (m) => m[0]);
    for (const tag of blankTargets) {
        if (!/rel=["'][^"']*noopener/i.test(tag)) {
            errors.push(`${page} contains target="_blank" link without rel="noopener": ${tag.slice(0, 90)}`);
        }
    }
    const assetRefs = Array.from(html.matchAll(/(?:href|src)=["'](assets\/[^"'?#]+)/g), (m) => m[1]);
    for (const rel of assetRefs) {
        if (!fs.existsSync(path.join(rootDir, rel))) {
            errors.push(`${page} references missing asset: ${rel}`);
        }
    }
    const pageRefs = Array.from(html.matchAll(/href=["']([A-Za-z0-9_-]+\.html)(?:[?#][^"']*)?["']/g), (m) => m[1]);
    for (const relPage of pageRefs) {
        if (!fs.existsSync(path.join(rootDir, relPage))) {
            errors.push(`${page} links to missing page: ${relPage}`);
        }
    }
}

// 6. Verify 6 regional homepages link cleanly to benchmarks.html and latest DMG
const shellJs = fs.readFileSync(path.join(rootDir, 'assets/js/atlas-shell.js'), 'utf8');
if (!shellJs.includes("'benchmarks.html'")) {
    errors.push('assets/js/atlas-shell.js missing benchmarks.html marketing link');
}
for (const idx of ['index.html', 'index-en.html', 'index-hk.html', 'index-tw.html', 'index-ja.html', 'index-ko.html']) {
    const content = fs.readFileSync(path.join(rootDir, idx), 'utf8');
    if (!content.includes('benchmarks.html')) {
        errors.push(`${idx} missing link to benchmarks.html`);
    }
    const releaseDescription = content.match(/<p class="platform-release-desc">(.+?)<\/p>/)?.[1];
    if (latestDmgSize && !releaseDescription?.includes(latestDmgSize)) {
        errors.push(idx + ' must display the current macOS release size: ' + latestDmgSize);
    }
    if (latestDmgRel && !content.includes(latestDmgRel)) {
        errors.push(`${idx} missing link to latest release ${latestDmgRel}`);
    }
}

if (errors.length > 0) {
    console.error('Site verification failed:\n' + errors.map((e) => ` - ${e}`).join('\n'));
    process.exit(1);
}

console.log(`✅ Verified ${jsFiles.length} JS/MJS modules, ${htmlPages.length} HTML pages, sitemap.xml (${locs.length} URLs), latest.json DMG hash, and AASA JSON.`);
