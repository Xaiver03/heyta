import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { openApp, switchView, switchTheme, parkCursor, waitForOverlaySettled } from './helpers';

/**
 * 收掉首启「欢迎导览」浮层（`welcome-tour-scrim`）。
 * 它会在冷启动后延迟弹出；本用例要连切多个视图，若不收掉，它的遮罩会挡住
 * rail 的「更多」按钮，表现为 click 被拦截超时（与本用例要测的东西无关）。
 */
async function dismissWelcomeTour(page: Page): Promise<void> {
  const scrim = page.getByTestId('welcome-tour-scrim');
  if ((await scrim.count()) === 0) return;
  const skip = page.getByRole('button', { name: '跳过' });
  if ((await skip.count()) > 0) {
    await skip.first().click({ timeout: 4000 }).catch(() => {});
  } else {
    await page.keyboard.press('Escape').catch(() => {});
  }
  await expect(scrim).toHaveCount(0, { timeout: 5000 }).catch(() => {});
}

test('空态场景在亮暗窄屏与减少动态效果下保留文案和操作', async ({ page }) => {
  test.setTimeout(180_000);
  const out = '../apps/web/evidence/state-illustrations';
  await mkdir(out, { recursive: true });
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await openApp(page);
  await dismissWelcomeTour(page);
  const records = [];
  for (const theme of ['light', 'dark'] as const) {
    if (theme === 'dark') await switchTheme(page, theme);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.emulateMedia({ reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
      for (const [view, id] of [['任务', 'tasks'], ['习惯', 'habits'], ['便签', 'notes'], ['倒数纪念日', 'countdown'], ['搜索', 'search']] as const) {
        await dismissWelcomeTour(page);
        await switchView(page, view);
        if (id === 'search') {
          await waitForOverlaySettled(page, 'search-overlay-surface');
          await waitForOverlaySettled(page, 'search-panel');
          await page.getByTestId('search-panel-input').fill('没有匹配的任务');
        }
        const scene = page.locator('[data-testid^="state-illustration-"], [data-testid$="-illustration"]').first();
        await expect(scene).toBeVisible();
        await expect(scene).toHaveAttribute('aria-hidden', 'true');
        const artwork = page.getByTestId(`state-artwork-${id}`);
        await expect(artwork).toBeVisible();
        await expect.poll(() => artwork.evaluate(el => {
          const img = el instanceof HTMLImageElement ? el : el.querySelector('img');
          return img !== null && img.complete && img.naturalWidth > 0;
        })).toBe(true);

        await expect.poll(() => scene.evaluate(el => Number(getComputedStyle(el).opacity))).toBe(1);
        const box = await scene.boundingBox();
        // 页面级空态插画自 2026-11-29 起随视口自适应（96/112/144；见
        // `StateIllustration.tsx` 的 `size` 档）。断言它比旧的 64 明显大、
        // 且不超过桌面档 144 的一点余量；下面还有"宽屏 > 窄屏"的自适应臂。
        expect(box?.width).toBeGreaterThan(64);
        expect(box?.width).toBeLessThanOrEqual(160);
        expect(box?.height).toBeLessThanOrEqual(160);
        await parkCursor(page);
        await page.screenshot({ path: `${out}/${id}-${width}-${theme}.png` });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        expect(overflow).toBe(false);
        records.push({ id, theme, width, reducedMotion: width === 390, box, overflow });
        if (id === 'search') {
          await page.keyboard.press('Escape');
          await expect(page.getByTestId('search-panel')).toBeHidden();
        }
      }
    }
  }
  await writeFile(`${out}/readout.json`, JSON.stringify(records, null, 2));
  // 插画尺寸必须随页面宽度自适应：同一场景在 1440 下应明显大于 390（亮色档）。
  for (const id of ['tasks', 'habits', 'notes', 'countdown', 'search'] as const) {
    const wide = records.find(r => r.id === id && r.width === 1440 && r.theme === 'light');
    const narrow = records.find(r => r.id === id && r.width === 390 && r.theme === 'light');
    expect(wide?.box?.width ?? 0).toBeGreaterThan(narrow?.box?.width ?? 0);
  }
  expect(pageErrors).toEqual([]);
});
