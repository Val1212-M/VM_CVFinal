// Renders 02-glass-dock.html in Chromium and checks: blur is applied, targets ≥ 44px, native radio semantics,
// dark-mode tokens switch, and the forced/high-contrast path makes glass opaque. Saves screenshots for review.
const path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 420, height: 640 } });
  const url = 'file://' + path.join(__dirname, '02-glass-dock.html');
  const probe = () => page.evaluate(() => {
    const dock = getComputedStyle(document.querySelector('.dock'));
    const spans = [...document.querySelectorAll('fieldset span')].map((s) => s.getBoundingClientRect());
    return { backdrop: dock.backdropFilter, bg: dock.backgroundColor,
             minTarget: Math.min(...spans.map((r) => Math.min(r.width, r.height))),
             radios: document.querySelectorAll('input[type=radio]').length,
             checked: [...document.querySelectorAll('input:checked')].map((i) => i.value),
             selected: (() => { const c = getComputedStyle(document.querySelector('input:checked + span'));
                                return { bg: c.backgroundColor, color: c.color }; })() };
  });
  await page.goto(url); const light = await probe();
  await page.screenshot({ path: path.join(__dirname, 'dock-light.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(400);                       // let the 150ms token transitions finish before the screenshot
  const dark = await probe();
  await page.screenshot({ path: path.join(__dirname, 'dock-dark.png') });
  await page.emulateMedia({ colorScheme: 'light', contrast: 'more' }); const more = await probe();
  // keyboard: Tab into the first group, arrow right moves the selection (native radio behaviour)
  await page.emulateMedia({ contrast: 'no-preference' }); await page.reload();
  await page.keyboard.press('Tab'); await page.keyboard.press('ArrowRight');
  const afterArrow = (await probe()).checked;
  console.log(JSON.stringify({ light, dark, more, afterArrow }, null, 1));
  assert.match(light.backdrop, /blur\(24px\)/); assert.ok(light.minTarget >= 44, 'hit targets ≥ 44px');
  assert.equal(light.radios, 6); assert.deepEqual(light.checked, ['64', '12']);
  assert.notEqual(light.bg, dark.bg, 'dark tokens applied');
  assert.deepEqual(dark.selected, { bg: 'rgb(28, 28, 30)', color: 'rgb(245, 245, 247)' }, 'selected segment readable in dark');
  assert.equal(more.backdrop, 'none'); assert.equal(more.bg, 'rgb(255, 255, 255)', 'opaque surface when contrast: more');
  assert.deepEqual(afterArrow, ['128', '12'], 'arrow key moves selection');
  console.log('ALL OK'); await browser.close();
})();
