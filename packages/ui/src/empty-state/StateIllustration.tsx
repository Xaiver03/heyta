/**
 * 空态微场景（共享 · 多种语义，按 tab 区分）
 * ==========================================
 *
 * 空态需要一点“这里是什么”的视觉线索，但不能用一张巨大的插画把空白
 * 页面变成宣传页。默认使用离线内嵌的 AI 手绘插画；**正式图未到位的 variant
 * 由 `selectStateArtwork` 回退到最接近的现有图（不白屏、不报错）**。
 * 图片加载失败时，用 Lucide 图标数据与少量 RN 图层恢复一个中性的紧凑场景。
 * 文案仍由 `EmptyState` 单独负责。
 *
 * 动效只负责首次出现时把状态变化变得不突兀：一次、短、只动图形本身。
 * `motion="none"` 给搜索等频繁重挂载的空态使用，系统减弱动效时也直接
 * 呈现终态。卸载时停止动画，避免导航切换后仍回调旧节点。
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Folder,
  Hourglass,
  LayoutGrid,
  Leaf,
  ListChecks,
  Route,
  Search,
  StickyNote,
  Sun,
  Tags,
  Trash2,
} from 'lucide';
import { HeytaIcon, type HeytaIconData } from '../icon/Icon.js';
import { useHeytaTokens, useHeytaUiTheme, useHeytaUiLocale } from '../theme.js';
import { selectStateArtwork, type StateIllustrationLocale } from './artwork.js';

export type { StateIllustrationLocale } from './artwork.js';

export type StateIllustrationVariant =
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

export type StateIllustrationMotion = 'enter' | 'none';

export interface StateIllustrationProps {
  readonly variant: StateIllustrationVariant;
  /** 宿主把 `useI18n().locale` 传入；无文字图在两种语言下可共享同一 PNG。 */
  readonly locale?: StateIllustrationLocale;
  /** 搜索等高频空态可以关闭入场动画，避免每次输入重播。 */
  readonly motion?: StateIllustrationMotion;
  /**
   * 尺寸档：
   *   · `page` —— 页面级空态。尺寸**随视口放大**（96/144/192，≥1280 最宽），
   *     不然一张 1440 宽的空白页里只有一个 64px 的图，整页显得又空又假；
   *   · `inline` —— 默认。卡片内、进度卡等装饰位保持 64px 的既有尺寸。
   *   只有页面级空态（`EmptyState` 的 `page` 档）才应该用 `page`。
   */
  readonly size?: 'inline' | 'page';
  readonly testID?: string;
}

const ICONS: Record<StateIllustrationVariant, HeytaIconData> = {
  tasks: ClipboardList,
  today: Sun,
  week: CalendarRange,
  completed: ListChecks,
  quadrant: LayoutGrid,
  projects: Folder,
  tags: Tags,
  trash: Trash2,
  calendar: CalendarDays,
  timeline: Route,
  countdown: Hourglass,
  habits: Leaf,
  notes: StickyNote,
  search: Search,
  complete: CheckCircle2,
  notifications: Bell,
};

function makeStyles(tokens: ReturnType<typeof useHeytaTokens>) {
  const panel = {
    position: 'absolute' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: tokens['radius.lg'],
    borderWidth: tokens['border-width.thin'],
  };

  return StyleSheet.create({
    root: { width: tokens['space.16'], height: tokens['space.16'], alignItems: 'center', justifyContent: 'center' },
    panel,
    sheetBack: {
      ...panel,
      width: tokens['space.12'],
      height: tokens['space.8'],
      backgroundColor: tokens['color.surface-sunken'],
      borderColor: tokens['color.border'],
      transform: [{ translateX: tokens['space.2'] }, { translateY: tokens['space.1'] }],
    },
    sheetFront: {
      ...panel,
      width: tokens['space.12'],
      height: tokens['space.10'],
      backgroundColor: tokens['color.primary-subtle'],
      borderColor: tokens['color.primary'],
    },
    taskPanel: {
      ...panel,
      width: tokens['space.16'],
      height: tokens['space.12'],
      alignItems: 'stretch',
      padding: tokens['space.2'],
      backgroundColor: tokens['color.surface'],
      borderColor: tokens['color.border'],
    },
    taskRows: { gap: tokens['space.1'] },
    taskRow: { flexDirection: 'row', alignItems: 'center', gap: tokens['space.1'] },
    checkbox: {
      width: tokens['space.2'],
      height: tokens['space.2'],
      borderRadius: tokens['radius.sm'],
      borderWidth: tokens['border-width.thin'],
      borderColor: tokens['color.primary'],
    },
    line: { height: tokens['border-width.thick'], flex: 1, borderRadius: tokens['radius.full'], backgroundColor: tokens['color.border-strong'] },
    noteBack: {
      ...panel,
      width: tokens['space.12'],
      height: tokens['space.10'],
      backgroundColor: tokens['color.surface-sunken'],
      borderColor: tokens['color.border'],
      transform: [{ translateX: -tokens['space.2'] }, { translateY: tokens['space.2'] }],
    },
    noteFront: {
      ...panel,
      width: tokens['space.12'],
      height: tokens['space.10'],
      backgroundColor: tokens['color.primary-subtle'],
      borderColor: tokens['color.primary'],
      transform: [{ translateX: tokens['space.2'] }, { translateY: -tokens['space.1'] }],
    },
    habitPanel: {
      ...panel,
      width: tokens['space.16'],
      height: tokens['space.12'],
      flexDirection: 'row',
      gap: tokens['space.2'],
      backgroundColor: tokens['color.surface'],
      borderColor: tokens['color.border'],
    },
    habitRecords: { gap: tokens['space.1'] },
    habitRecordRow: { flexDirection: 'row', gap: tokens['space.1'] },
    habitDot: { width: tokens['space.2'], height: tokens['space.2'], borderRadius: tokens['radius.full'], backgroundColor: tokens['color.primary'] },
    habitDotMuted: { width: tokens['space.2'], height: tokens['space.2'], borderRadius: tokens['radius.full'], backgroundColor: tokens['color.primary-subtle-hover'] },
    calendarPanel: {
      ...panel,
      width: tokens['space.16'],
      height: tokens['space.12'],
      backgroundColor: tokens['color.surface'],
      borderColor: tokens['color.border'],
    },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', width: tokens['space.12'], gap: tokens['space.1'], justifyContent: 'center' },
    calendarCell: { width: tokens['space.2'], height: tokens['space.2'], borderRadius: tokens['radius.sm'], backgroundColor: tokens['color.surface-sunken'] },
    calendarCellActive: { width: tokens['space.2'], height: tokens['space.2'], borderRadius: tokens['radius.sm'], backgroundColor: tokens['color.primary'] },
    searchBack: {
      ...panel,
      width: tokens['space.12'],
      height: tokens['space.10'],
      backgroundColor: tokens['color.surface-sunken'],
      borderColor: tokens['color.border'],
      transform: [{ translateX: -tokens['space.2'] }, { translateY: tokens['space.2'] }],
    },
    searchFront: {
      ...panel,
      width: tokens['space.12'],
      height: tokens['space.10'],
      backgroundColor: tokens['color.surface'],
      borderColor: tokens['color.primary'],
      transform: [{ translateX: tokens['space.2'] }, { translateY: -tokens['space.1'] }],
    },
    searchLine: { width: tokens['space.8'], height: tokens['border-width.thick'], borderRadius: tokens['radius.full'], backgroundColor: tokens['color.border-strong'], marginTop: tokens['space.1'] },
    completePanel: {
      ...panel,
      width: tokens['space.16'],
      height: tokens['space.12'],
      backgroundColor: tokens['color.success-subtle'],
      borderColor: tokens['color.success-strong'],
    },
    particle: { position: 'absolute', width: tokens['space.2'], height: tokens['space.2'], borderRadius: tokens['radius.full'], backgroundColor: tokens['color.success-strong'] },
    particleOne: { transform: [{ translateX: -tokens['space.8'] }, { translateY: -tokens['space.6'] }] },
    particleTwo: { transform: [{ translateX: tokens['space.8'] }, { translateY: -tokens['space.2'] }] },
    particleThree: { transform: [{ translateX: tokens['space.6'] }, { translateY: tokens['space.6'] }] },
  });
}

function TaskScene({ styles }: { styles: ReturnType<typeof makeStyles> }): React.JSX.Element {
  return (
    <View style={styles.taskPanel}>
      <View style={styles.taskRows}>
        {[0, 1, 2].map((row) => (
          <View key={row} style={styles.taskRow}>
            <View style={styles.checkbox} />
            <View style={[styles.line, row === 2 ? { flex: 0.55 } : undefined]} />
          </View>
        ))}
      </View>
    </View>
  );
}

function NoteScene({ styles, tokens }: { styles: ReturnType<typeof makeStyles>; tokens: ReturnType<typeof useHeytaTokens> }): React.JSX.Element {
  return <View style={styles.root}><View style={styles.noteBack} /><View style={styles.noteFront}><HeytaIcon data={ICONS.notes} size={tokens['icon.lg']} color={tokens['color.primary']} strokeWidth={1.5} /></View></View>;
}

function HabitScene({ styles, tokens }: { styles: ReturnType<typeof makeStyles>; tokens: ReturnType<typeof useHeytaTokens> }): React.JSX.Element {
  return (
    <View style={styles.habitPanel}>
      <View style={styles.habitRecords}>
        <View style={styles.habitRecordRow}><View style={styles.habitDot} /><View style={styles.habitDot} /></View>
        <View style={styles.habitRecordRow}><View style={styles.habitDot} /><View style={styles.habitDotMuted} /></View>
      </View>
      <HeytaIcon data={ICONS.habits} size={tokens['icon.sm']} color={tokens['color.primary']} strokeWidth={1.5} />
    </View>
  );
}

function CalendarScene({ styles, tokens }: { styles: ReturnType<typeof makeStyles>; tokens: ReturnType<typeof useHeytaTokens> }): React.JSX.Element {
  return <View style={styles.calendarPanel}><HeytaIcon data={ICONS.calendar} size={tokens['icon.sm']} color={tokens['color.primary']} strokeWidth={1.5} /><View style={styles.calendarGrid}>{[0, 1, 2, 3, 4, 5].map((cell) => <View key={cell} style={cell === 3 ? styles.calendarCellActive : styles.calendarCell} />)}</View></View>;
}

function SearchScene({ styles, tokens }: { styles: ReturnType<typeof makeStyles>; tokens: ReturnType<typeof useHeytaTokens> }): React.JSX.Element {
  return <View style={styles.root}><View style={styles.searchBack} /><View style={styles.searchFront}><HeytaIcon data={ICONS.search} size={tokens['icon.lg']} color={tokens['color.primary']} strokeWidth={1.5} /><View style={styles.searchLine} /></View></View>;
}

function CompleteScene({ styles, tokens }: { styles: ReturnType<typeof makeStyles>; tokens: ReturnType<typeof useHeytaTokens> }): React.JSX.Element {
  return <View style={styles.root}><View style={[styles.particle, styles.particleOne]} /><View style={[styles.particle, styles.particleTwo]} /><View style={[styles.particle, styles.particleThree]} /><View style={styles.completePanel}><HeytaIcon data={ICONS.complete} size={tokens['icon.lg']} color={tokens['color.success-strong']} strokeWidth={1.5} /></View></View>;
}

/** 语义空态插画：只画图形层，文案由 `EmptyState` 单独负责。 */
export function StateIllustration({ variant, locale, motion = 'enter', size = 'inline', testID }: StateIllustrationProps): React.JSX.Element {
  const tokens = useHeytaTokens();
  // 页面级空态按视口放大：以最大间距 token（space.16 = 64）为基准做整数倍，
  // 三档 96 / 112 / 144，随窗口宽度自适应，避免固定 64px 在大页面上显得空。
  const { width: viewportWidth } = useWindowDimensions();
  const artScale = size === 'page' ? (viewportWidth >= 1280 ? 2.25 : viewportWidth >= 768 ? 1.75 : 1.5) : 1;
  const artSize = Math.round(tokens['space.16'] * artScale);
  const { reducedMotion, native } = useHeytaUiTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const progress = useRef(new Animated.Value(1)).current;
  const [failedVariant, setFailedVariant] = useState<StateIllustrationVariant | null>(null);
  const animate = motion === 'enter' && !reducedMotion;
  const inheritedLocale = useHeytaUiLocale();
  const artwork = selectStateArtwork(locale ?? inheritedLocale, variant);

  useEffect(() => {
    if (!animate) {
      progress.stopAnimation();
      progress.setValue(1);
      return undefined;
    }

    const easing = native.easing('ease.enter');
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: tokens['duration.fast'],
      easing: easing === null ? Easing.linear : Easing.bezier(...easing),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [animate, native, progress, tokens]);

  let scene: React.JSX.Element;
  switch (variant) {
    case 'tasks': scene = <TaskScene styles={styles} />; break;
    case 'notes': scene = <NoteScene styles={styles} tokens={tokens} />; break;
    case 'habits': scene = <HabitScene styles={styles} tokens={tokens} />; break;
    case 'calendar': scene = <CalendarScene styles={styles} tokens={tokens} />; break;
    case 'search': scene = <SearchScene styles={styles} tokens={tokens} />; break;
    case 'complete': scene = <CompleteScene styles={styles} tokens={tokens} />; break;
    // 新 variant 的正式图未到位时 `selectStateArtwork` 会回退到现有图，正常不会走到这里；
    // 仅当那张回退图也加载失败时，用一个中性的清单场景兜底（绝不空着）。
    default: scene = <TaskScene styles={styles} />; break;
  }

  return (
    <Animated.View
      aria-hidden={true}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID ?? `state-illustration-${variant}`}
      style={[styles.root, {
        width: artSize,
        height: artSize,
        opacity: progress,
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [tokens['space.2'], 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [tokens['motion.press-scale'], 1] }) },
        ],
      }]}
    >
      {failedVariant === variant ? scene : (
        <Image
          source={{ uri: artwork }}
          style={{ width: artSize, height: artSize }}
          resizeMode="contain"
          accessible={false}
          onError={() => setFailedVariant(variant)}
          testID={`state-artwork-${variant}`}
        />
      )}
    </Animated.View>
  );
}
