#!/usr/bin/env node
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
        if (!parsed?.applinks?.details?.[0]?.appIDs?.includes('ZRWP64AFB4.com.yexufeng.atlasai')) {
            errors.push('AASA missing ZRWP64AFB4.com.yexufeng.atlasai');
        }
    } catch (err) {
        errors.push(`Invalid AASA JSON: ${err.message}`);
    }
}

// 3. Verify sitemap.xml includes benchmarks.html and every listed URL file exists
const sitemapPath = path.join(rootDir, 'sitemap.xml');
const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
const locs = Array.from(sitemapXml.matchAll(/<loc>https:\/\/wwwatlasai\.com\/([^<]*)<\/loc>/g), (m) => m[1]);
if (!locs.includes('benchmarks.html')) {
    errors.push('sitemap.xml does not include benchmarks.html');
}
for (const rel of locs) {
    const target = rel === '' ? 'index.html' : rel;
    if (!fs.existsSync(path.join(rootDir, target))) {
        errors.push(`sitemap.xml references missing file: ${target}`);
    }
}

// 4. Verify relative HTML asset references exist on key public & workspace pages
const htmlPages = fs.readdirSync(rootDir).filter((f) => f.endsWith('.html') && !/^(test|debug)-/.test(f));
for (const page of htmlPages) {
    const html = fs.readFileSync(path.join(rootDir, page), 'utf8');
    const refs = Array.from(html.matchAll(/(?:href|src)=["'](assets\/[^"'?#]+)/g), (m) => m[1]);
    for (const rel of refs) {
        if (!fs.existsSync(path.join(rootDir, rel))) {
            errors.push(`${page} references missing asset: ${rel}`);
        }
    }
}

// 5. Verify benchmarks.html is linked from atlas-shell.js and all 6 regional homepages
const shellJs = fs.readFileSync(path.join(rootDir, 'assets/js/atlas-shell.js'), 'utf8');
if (!shellJs.includes("'benchmarks.html'")) {
    errors.push('assets/js/atlas-shell.js missing benchmarks.html marketing link');
}
for (const idx of ['index.html', 'index-en.html', 'index-hk.html', 'index-tw.html', 'index-ja.html', 'index-ko.html']) {
    const content = fs.readFileSync(path.join(rootDir, idx), 'utf8');
    if (!content.includes('benchmarks.html')) {
        errors.push(`${idx} missing link to benchmarks.html`);
    }
}

if (errors.length > 0) {
    console.error('Site verification failed:\n' + errors.map((e) => ` - ${e}`).join('\n'));
    process.exit(1);
}

console.log(`✅ Verified ${jsFiles.length} JS/MJS modules, ${htmlPages.length} HTML pages, sitemap.xml (${locs.length} URLs), and AASA JSON.`);
