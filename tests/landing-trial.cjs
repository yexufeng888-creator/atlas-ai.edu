// Run with the same Playwright installation as atlas-ui-v3.cjs.
// Each trial uses a new, offline browser context. Never contact a live account.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const origin = 'https://atlas-preview.test';
const locales = ['', '-hk', '-tw', '-en', '-ja', '-ko'];

async function visit(browser, suffix, width, height, theme) {
  const context = await browser.newContext({
    viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce',
    isMobile: width <= 480, hasTouch: width <= 480
  });
  try {
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        return route.fulfill({ status: 404, body: '' });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.setDefaultTimeout(10000);
    const home = origin + '/index' + suffix + '.html';
    await page.goto(home);
    const commit = page.locator('[data-sandbox-commit]');
    const presets = page.locator('[data-sandbox-preset]');
    const input = page.locator('[data-sandbox-input]');
    const memories = page.locator('[data-sandbox-memories]');
    const state = () => page.evaluate(() => window.AtlasOS.getState());
    await page.waitForSelector('[data-sandbox-commit]:enabled');
    assert.equal(await page.locator('.hero-copy a').count(), 2);
    const opacity = await page.locator('.hero-cinema-stage').evaluate((el) => Number(getComputedStyle(el).opacity));
    assert.ok(opacity < 0.2, 'reduced motion must not wash out the headline');
    if (width > 1080) {
      await page.setViewportSize({ width: 1081, height });
      await page.waitForFunction(() => {
        const region = document.getElementById('regionBtn').getBoundingClientRect();
        return window.innerWidth === 1081 && region.width > 0 && region.right <= window.innerWidth;
      });
      await page.setViewportSize({ width, height });
      await page.waitForFunction((target) => window.innerWidth === target, width);
    }
    assert.equal(await page.locator('.hero-copy a').last().getAttribute('href'), 'download.html');
    assert.equal(await page.locator('.atlas-nav-link[href="#live-sandbox"]').count(), 1);
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      trialTop: document.getElementById('live-sandbox').getBoundingClientRect().top,
      height: document.documentElement.scrollHeight
    }));
    assert.ok(layout.width <= width + 1, 'overflow on ' + home);
    assert.ok(layout.trialTop < height * 1.6, 'trial should appear on the second screen');
    await page.locator('.hero-copy a[href="#live-sandbox"]').click();
    assert.equal(page.url(), home + '#live-sandbox');
    assert.ok((await input.boundingBox()).y < height);
    const snapshot = await state();
    assert.ok((await memories.locator('span').count()) >= 1, 'review should match example context');
    assert.match(await page.locator('[data-sandbox-task-meta]').innerText(), /14:00|2 PM/i);

    const prep = await page.locator('[data-sandbox-action-title]').textContent();
    assert.ok(prep && (await input.inputValue()).endsWith(prep), 'stated preparation is shown as the next step');
    assert.ok(!(await page.locator('[data-sandbox-task-title]').textContent()).includes(prep));

    await presets.nth(2).click();
    assert.equal(await memories.locator('span').count(), 0, 'an errand should not match unrelated work');
    assert.ok((await memories.innerText()).trim());
    assert.match(await page.locator('[data-sandbox-task-meta]').innerText(), /10:00|10 AM/i);
    if (!suffix) {
      await input.fill('周五下午三点和同事开会，提前准备资料');
      assert.match(await page.locator('[data-sandbox-task-meta]').innerText(), /周五 下午三点/);
      assert.equal(await page.locator('[data-sandbox-action-title]').textContent(), '提前准备资料');
      await input.fill('周五 29:00 去图书馆');
      assert.doesNotMatch(await page.locator('[data-sandbox-task-meta]').innerText(), /9:00/);
    }
    await input.fill('   ');
    assert.ok(await commit.isDisabled());
    assert.equal(await page.locator('[data-sandbox-preset][aria-pressed="true"]').count(), 0);
    assert.equal(await memories.textContent(), '');
    await input.fill('<b>test</b>');
    assert.equal(await page.locator('[data-sandbox-task-title]').textContent(), '<b>test</b>');
    assert.equal(await page.locator('[data-sandbox-task-title] b').count(), 0);
    assert.deepEqual((await state()).summary, snapshot.summary, 'typing must not change the workspace');

    await presets.nth(1).click();
    const preference = await input.inputValue();
    await commit.click();
    assert.ok(await commit.isDisabled());
    const afterPreference = await state();
    assert.equal(afterPreference.memories[0].content, preference);
    assert.equal(afterPreference.memories[0].category, 'preferences');
    assert.equal(afterPreference.summary.total_memories, snapshot.summary.total_memories + 1);
    assert.equal(afterPreference.summary.active_tasks, snapshot.summary.active_tasks);
    assert.equal(await page.locator('[data-live-memory-title]').textContent(), afterPreference.memories[0].title);

    await presets.nth(2).click();
    const taskText = await input.inputValue();
    await commit.click();
    assert.ok(await commit.isDisabled());
    const afterTask = await state();
    assert.equal(afterTask.tasks[0].title, taskText);
    assert.equal(afterTask.summary.active_tasks, snapshot.summary.active_tasks + 1);
    assert.equal(afterTask.summary.total_memories, snapshot.summary.total_memories + 2);
    assert.equal(await page.locator('[data-live-focus-title]').textContent(), taskText);
    await page.locator('.trial-actions a').click();
    assert.equal(page.url(), home + '#overview');
    await page.reload();
    await page.waitForSelector('[data-sandbox-commit]:enabled');
    assert.equal((await state()).tasks[0].title, taskText, 'saved task should survive reload');
    assert.equal(await page.locator('[data-live-focus-title]').textContent(), taskText);

    await page.locator('a[href="#atlas-2-showcase"]').first().click();
    const target = page.locator('#atlas-2-showcase');
    assert.ok(await target.isVisible(), 'click opens the chapter before scrolling');
    assert.ok(Math.abs((await target.boundingBox()).y) < 160, 'chapter lands under the navigation');
    await page.goto(home + '#chip-performance');
    await page.waitForSelector('#chip-performance:visible');
    await page.reload();
    await page.waitForSelector('#chip-performance:visible');
    assert.ok(await page.locator('[data-chip-go]').count() > 1);
    assert.deepEqual(errors, []);
    console.log('OK', suffix || 'zh-CN', theme, width, layout.height, 'trial at', layout.trialTop);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const suffix of locales) {
      await visit(browser, suffix, 390, 844, 'light');
      await visit(browser, suffix, 1440, 900, 'dark');
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
