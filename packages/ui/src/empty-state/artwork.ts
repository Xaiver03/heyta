import generatedArtwork from './state-artwork.generated.json';

export type StateIllustrationLocale = 'zh-CN' | 'en';

/**
 * 空态插画的语义 variant。
 *
 * ⚠️ **必须与 `StateIllustration.tsx` 的 `StateIllustrationVariant` 逐字一致**
 * （那个是消费侧类型，这里是资源映射侧 —— 两侧同改，避免漂移；
 * `state-illustration-artwork.spec.ts` 会枚举全部 variant 断言都有可用的图）。
 *
 * 2026-11-29：从 6 种扩到 16 种，按"打开的 tab / 任务筛选"各给一张专属插画的骨架。
 * 正式图未到位的 variant 走 `STATE_ARTWORK_FALLBACK`（复用最接近的现有图），
 * 不白屏、不报错；把新图补进 `state-artwork.generated.json` 后自动优先用专属图。
 */
export type StateIllustrationArtworkVariant =
  | 'tasks'
  | 'today'
  | 'week'
  | 'completed'
  | 'quadrant'
  | 'projects'
  | 'tags'
  | 'trash'
  | 'calendar'
  | 'timeline'
  | 'countdown'
  | 'habits'
  | 'notes'
  | 'search'
  | 'complete'
  | 'notifications';

export type StateIllustrationArtwork = Readonly<
  Record<StateIllustrationLocale, Readonly<Partial<Record<StateIllustrationArtworkVariant, string>>>>
>;

/**
 * 单份存储、双 locale 共享**同一个对象引用**：生成文件只存一份 base64，
 * `zh-CN` / `en` 指向它，不把同一份 base64 在包里存两遍。
 */
const SHARED_ARTWORK: Readonly<Partial<Record<StateIllustrationArtworkVariant, string>>> =
  generatedArtwork as unknown as Readonly<Partial<Record<StateIllustrationArtworkVariant, string>>>;

export const STATE_ARTWORK: StateIllustrationArtwork = {
  'zh-CN': SHARED_ARTWORK,
  en: SHARED_ARTWORK,
};

/**
 * 缺图回退表：新 variant 的**正式图还没到位**时，先复用最接近的现有图。
 *
 * 这是"骨架可先上、图后补"的关键：任何 variant 都一定解析得到一张合法 PNG，
 * 不会出现 `src=undefined` 的空白/报错。补图只需往生成 json 加键，无需改这里。
 */
export const STATE_ARTWORK_FALLBACK: Readonly<
  Record<StateIllustrationArtworkVariant, StateIllustrationArtworkVariant>
> = {
  tasks: 'tasks',
  today: 'tasks',
  week: 'tasks',
  completed: 'complete',
  quadrant: 'tasks',
  projects: 'tasks',
  tags: 'notes',
  trash: 'tasks',
  calendar: 'calendar',
  timeline: 'calendar',
  countdown: 'calendar',
  habits: 'habits',
  notes: 'notes',
  search: 'search',
  complete: 'complete',
  notifications: 'complete',
};

/**
 * 取某 variant 的运行时 PNG（data URI）。先找专属图，找不到就回退，最后兜底 tasks。
 * 🔴 任何 variant 都必须返回合法 PNG —— 否则插画层会 `src=undefined` 白屏。
 */
export function selectStateArtwork(
  locale: StateIllustrationLocale,
  variant: StateIllustrationArtworkVariant,
): string {
  const map = STATE_ARTWORK[locale] ?? STATE_ARTWORK['zh-CN'];
  const direct = map[variant];
  if (direct !== undefined) return direct;
  const fallback = STATE_ARTWORK['zh-CN'][STATE_ARTWORK_FALLBACK[variant]];
  if (fallback !== undefined) return fallback;
  return STATE_ARTWORK['zh-CN'].tasks!;
}
