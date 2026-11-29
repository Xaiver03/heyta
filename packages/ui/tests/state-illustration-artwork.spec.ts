import { describe, expect, it } from 'vitest';

import {
  selectStateArtwork,
  STATE_ARTWORK,
  STATE_ARTWORK_FALLBACK,
  type StateIllustrationArtworkVariant,
} from '../src/empty-state/artwork.js';

/** 全部 16 个 variant（与 StateIllustration.tsx 的联合逐字一致）。 */
const VARIANTS: readonly StateIllustrationArtworkVariant[] = [
  'tasks',
  'today',
  'week',
  'completed',
  'quadrant',
  'projects',
  'tags',
  'trash',
  'calendar',
  'timeline',
  'countdown',
  'habits',
  'notes',
  'search',
  'complete',
  'notifications',
];

describe('StateIllustration 双语资源映射', () => {
  it('每个 variant（含尚未出图的）都能解析到一张合法 PNG —— 缺图走回退，绝不 src=undefined', () => {
    for (const locale of ['zh-CN', 'en'] as const) {
      for (const variant of VARIANTS) {
        expect(selectStateArtwork(locale, variant), `${locale}/${variant}`).toMatch(
          /^data:image\/png;base64,/,
        );
      }
    }
  });

  it('中英文共享同一运行时 PNG（无文字原图）', () => {
    for (const variant of VARIANTS) {
      expect(selectStateArtwork('zh-CN', variant)).toBe(selectStateArtwork('en', variant));
    }
  });

  it('回退表覆盖全部 variant，且每个回退目标都真的有图（不会回退到空）', () => {
    for (const variant of VARIANTS) {
      const target = STATE_ARTWORK_FALLBACK[variant];
      expect(target, `${variant} 缺回退项`).toBeDefined();
      expect(
        STATE_ARTWORK['zh-CN'][target],
        `${variant} 回退到 ${target}，但 ${target} 没有图`,
      ).toMatch(/^data:image\/png;base64,/);
    }
  });

  it('locale 选择是显式的，宿主可直接把 useI18n().locale 传入', () => {
    expect(selectStateArtwork('en', 'tasks')).toBe(STATE_ARTWORK.en.tasks);
    expect(selectStateArtwork('zh-CN', 'tasks')).toBe(STATE_ARTWORK['zh-CN'].tasks);
  });

  it('现有 6 张已出图的 variant 仍直接命中（不是靠回退）', () => {
    for (const v of ['tasks', 'notes', 'habits', 'calendar', 'search', 'complete'] as const) {
      expect(STATE_ARTWORK['zh-CN'][v], `${v} 应有专属图`).toMatch(/^data:image\/png;base64,/);
    }
  });
});
