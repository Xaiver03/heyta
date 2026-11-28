import generatedArtwork from './state-artwork.generated.json';

export type StateIllustrationLocale = 'zh-CN' | 'en';

export type StateIllustrationArtworkVariant =
  | 'tasks'
  | 'notes'
  | 'habits'
  | 'calendar'
  | 'search'
  | 'complete';

export type StateIllustrationArtwork = Readonly<
  Record<StateIllustrationLocale, Readonly<Record<StateIllustrationArtworkVariant, string>>>
>;

/**
 * 双语资源映射。当前六张原图都没有文字，因此中英文共用同一份运行时 PNG；
 * 仍保留 locale 这一层，未来某张插画需要语言化时不会把选择逻辑散到宿主。
 *
 * 🔴 单份存储、双 locale 共享**同一个对象引用**：生成文件只存一份 256 档
 *    base64（约 240KB），`zh-CN` / `en` 指向它。既满足"两种语言选择显式"，
 *    又不把同一份 base64 在包里存两遍（那会让四端产物凭空多出 ~240KB）。
 */
const SHARED_ARTWORK: Readonly<Record<StateIllustrationArtworkVariant, string>> =
  generatedArtwork as Readonly<Record<StateIllustrationArtworkVariant, string>>;

export const STATE_ARTWORK: StateIllustrationArtwork = {
  'zh-CN': SHARED_ARTWORK,
  en: SHARED_ARTWORK,
};

export function selectStateArtwork(
  locale: StateIllustrationLocale,
  variant: StateIllustrationArtworkVariant,
): string {
  return STATE_ARTWORK[locale][variant] ?? STATE_ARTWORK['zh-CN'][variant];
}
