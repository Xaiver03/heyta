import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  loadSavedWindowBounds,
  MAIN_WINDOW_POLICY,
  resolveWindowBounds,
  saveWindowBounds,
  SETTINGS_WINDOW_POLICY,
} from '../src/window-state.js';

const dirs: string[] = [];

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('桌面端窗口几何推荐尺寸与记忆', () => {
  it('首次打开无存档时采用推荐尺寸 1200×780 并在主屏居中', () => {
    const resolved = resolveWindowBounds(undefined, MAIN_WINDOW_POLICY, [
      { x: 0, y: 0, width: 1440, height: 900 },
    ]);
    expect(resolved).toEqual({
      x: 120,
      y: 60,
      width: 1200,
      height: 780,
      isMaximized: false,
    });
  });

  it('恢复上次拖拽位置与宽高，并将过小尺寸夹回安全下限 820×580', () => {
    const resolved = resolveWindowBounds(
      { x: 180, y: 90, width: 420, height: 300, isMaximized: false },
      MAIN_WINDOW_POLICY,
      [{ x: 0, y: 0, width: 1920, height: 1080 }],
    );
    expect(resolved).toEqual({
      x: 180,
      y: 90,
      width: 820,
      height: 580,
      isMaximized: false,
    });
  });

  it('外接显示器断开后，原本落在屏外的坐标自动夹回主屏可见区域', () => {
    const resolved = resolveWindowBounds(
      { x: 2600, y: 1400, width: 1280, height: 800, isMaximized: true },
      MAIN_WINDOW_POLICY,
      [{ x: 0, y: 0, width: 1440, height: 900 }],
    );
    expect(resolved.x).toBe(160);
    expect(resolved.y).toBe(100);
    expect(resolved.width).toBe(1280);
    expect(resolved.height).toBe(800);
    expect(resolved.isMaximized).toBe(true);
  });

  it('主窗口与设置窗口各自持久化且互不覆盖', () => {
    const dir = mkdtempSync(join(tmpdir(), 'heyta-winstate-'));
    dirs.push(dir);
    const file = join(dir, 'window-state.json');

    saveWindowBounds(file, 'main', { x: 100, y: 80, width: 1320, height: 840, isMaximized: false });
    saveWindowBounds(file, 'settings', {
      x: 240,
      y: 120,
      width: SETTINGS_WINDOW_POLICY.defaultWidth,
      height: SETTINGS_WINDOW_POLICY.defaultHeight,
      isMaximized: false,
    });

    expect(loadSavedWindowBounds(file, 'main')).toEqual({
      x: 100,
      y: 80,
      width: 1320,
      height: 840,
      isMaximized: false,
    });
    expect(loadSavedWindowBounds(file, 'settings')).toEqual({
      x: 240,
      y: 120,
      width: 960,
      height: 680,
      isMaximized: false,
    });
  });
});
