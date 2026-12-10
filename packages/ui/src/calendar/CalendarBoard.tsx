/**
 * `CalendarBoard` —— 月历 + 选中那天的任务，**四端同一份**
 * ==========================================================
 *
 * 「任务」页回答"现在该干什么"，这一页回答"哪天有什么事" —— 本地优先的任务
 * 应用里，这两件事都得有，否则安排一周的活只能靠翻列表。
 *
 * ## 它是从哪来的
 *
 * `apps/mobile` 从 2026-09 起就有一个 439 行的月历，而 `apps/web` **一个都没有**
 *（产品负责人给的参考 IA 里，日历是 5 个主菜单之一）。这一刀把**渲染**提上来，
 * 数学仍在 `@heyta/domain`（`monthGrid` / `startOfMonth` / `addMonths` / `isoWeekday`）。
 *
 * ## 🔴 当日列表**复用共享 `TaskList`**，不自己画行
 *
 * 这一条是刻意选的，不是一个省事的写法：`dida-view-unification.md` §4.2 的判据是
 * 「日历格里的行 = `<TaskRow density="minimal" />`。**不是三份 JSX。**」
 * 而在此之前 `minimal` 这一档**没有任何消费者** —— 它被定义、被测试、
 * 却没人用（"定义了但没人用"正是这一层最容易被误判成"已完成"的状态）。
 * 现在它有了。
 *
 * ## 本目录不许 `import '@heyta/i18n'`
 *
 * 文案全部由宿主的 `labels` 注入（理由见 `model.ts` 文件头）。
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { HeytaNativeTokens, TokenName } from '@heyta/design-system';
import {
  DAYS_PER_WEEK,
  isoWeek,
  isoWeekday,
  lunarDayLabel,
  monthGrid,
  weekGrid,
  type CountdownEvent,
  type LocalDate,
  type LocalTime,
  type MonthGridCell,
  type Task,
} from '@heyta/domain';
import { Quadrant } from '@heyta/domain';
import { CalendarDays, Repeat } from 'lucide';

import { EmptyState } from '../empty-state/EmptyState.js';
import { HeytaIcon } from '../icon/Icon.js';
import { TaskList } from '../task-list/TaskList.js';
import type { TaskRow } from '../task-list/model.js';
import { useHeytaText, useHeytaTokens } from '../theme.js';
import { CalendarDayBoard } from './CalendarDayBoard.js';
import { CalendarEventRow } from './CalendarEventRow.js';
import { CalendarYearBoard } from './CalendarYearBoard.js';
import { CalendarToolbar } from './CalendarToolbar.js';
import {
  calendarCellBars,
  calendarCursorFor,
  calendarDayTone,
  MAX_CALENDAR_BARS,
  MAX_WEEK_CALENDAR_BARS,
  groupEventsByOccurrence,
  multiWeekGrid,
  yearRangeOf,
  calendarDayMarkerView,
  groupTasksByCalendarDate,
  type CalendarDayMarker,
  type CalendarEventBarLabels,
  type CalendarBoardLabels,
  type CalendarCellBar,
  type CalendarViewKind,
  type CalendarDayTone,
} from './model.js';

export interface CalendarBoardProps {
  /** 全部候选任务。**没设截止时间的不会出现在日历上**。 */
  readonly tasks: readonly Task[];
  /** 今天的本地日历日。 */
  readonly today: LocalDate;
  /** 正在显示的月份（用该月里任意一天表示）。 */
  readonly cursor: LocalDate;
  /** 选中的那一天。 */
  readonly selected: LocalDate;
  readonly onCursorChange: (date: LocalDate) => void;
  /**
   * 「今天」跳回（滴答式头部）。给了才渲染头部的「今天」按钮；
   * 宿主的实现通常是 `onSelect(today)` + `onCursorChange(startOfMonth(today))`。
   */
  readonly onToday?: (() => void) | undefined;
  /** 点某一天（宿主应当**同时**把月份跟过去，见下）。 */
  readonly onSelect: (date: LocalDate) => void;
  /**
   * 年档里点某一张月卡（R13）。**给的是那个月的 1 号。**
   *
   * ⚠️ 可选，而**不给时月卡整块不可点** —— 这不是偷懒，是 §9.3 那条立场
   *   （「不摆点了没反应的菜单项」）在年档的落地形状：共享层不知道宿主的
   *   "点一张月卡该去哪"，那就由宿主明说；宿主没说，界面就不假装能点。
   *   两个宿主目前都接了（切到那个月的月档、游标跟过去、**选中那天不动**）。
   */
  readonly onPickMonth?: ((monthFirstDay: LocalDate) => void) | undefined;
  readonly onToggleTask: (taskId: string) => void;
  /**
   * 点整行。**不给时整行不可点**（共享 `TaskList` 的契约：
   * 它刻意不把"没给 onOpenTask"降级成"点行 = 切换完成"）。
   */
  readonly onOpenTask?: ((taskId: string) => void) | undefined;
  /** 正在写入的任务 id —— 防止连点产生两次 toggle。 */
  readonly busyTaskId?: string | null | undefined;
  readonly labels: CalendarBoardLabels;
  readonly testID?: string | undefined;
  /**
   * 工具栏（`‹ 月份 ›  今天`）摆在哪。
   *
   * 🔴 **默认 `'inline'`（画在月历卡片里）不是偏好，是兼容**：移动端没有页头插槽，
   * 而新 props 一律必须可选，否则两端同时红（§9.1）。
   * `'external'` 只把这一格**撤掉**，板子其余部分一字不改 ——
   * 宿主（Web）负责把**同一个** `CalendarToolbar` 挂到 `header.ht-header` 里。
   *
   * ⚠️ 选了 `'external'` 又不传 `onToday`，界面上就**没有任何**「回到今天」入口
   *      （页脚那颗会按下面的规则撤掉）。这两条是配在一起用的，不是两个独立开关。
   */
  readonly toolbar?: 'inline' | 'external' | undefined;
  /**
   * 看哪一段：**月**（6 行 42 格）还是**周**（1 行 7 格）。
   *
   * 默认 `'month'` 不是偏好，是**兼容** —— 移动端现在没有档位切换入口，
   * 新 props 一律可选，否则两端同时红（§9.1）。
   *
   * 🔴 周视图**不是**"把月视图裁一行"：两者的 `inMonth` 参照不同
   *   （月：这一格属于显示的那个月；周：属于锚点日那个月 —— 见 `weekGrid`），
   *   而且点格子时游标要跟去的地方也不同（见下面的 `pickDay`）。
   */
  readonly view?: CalendarViewKind | undefined;
  /**
   * 当前时刻（epoch ms）。**只在日档有用**：那条"现在"线要它才画得了。
   *
   * ⚠️ 可选且**不给就不画** —— 界面状态 store 里不存时钟（存了就会漂：刷新后
   *   那条线停在旧时刻，而它看着和"活的"一模一样）。宿主从任务 store 的 `now` 透传。
   */
  readonly now?: number | undefined;
  /**
   * 工具栏**末尾**那一格的内容（Web 用它挂视图档位下拉）。
   *
   * ⚠️ 只有 `toolbar='inline'` 时才会用到 —— `'external'` 时工具栏由宿主自己
   *    渲染，宿主直接把同一份内容传给 `CalendarToolbar` 的 `trailing`。
   *    这里不预先替宿主决定"那一格放什么"，共享层不认识同步、也不认识宿主的面包屑。
   */
  readonly toolbarTrailing?: React.ReactNode;
  /**
   * 工具栏里那行月份/日期标题要不要画。
   *
   * 移动端把"当前范围"提到了 `Screen` 标题栏（点它切档），所以这里传 true ——
   * 否则同一屏上下各写一遍「2026年11月」。web 不传（它的页头没有这层）。
   */
  readonly hideToolbarTitle?: boolean;
  /**
   * 日档外观：`card`（默认，带卡）/ `flat`（无边框无底色，贴 Apple 日历）。
   * 透传给 `CalendarDayBoard`；默认 `undefined` = `card`，web 行为不变。
   */
  readonly boardAppearance?: 'card' | 'flat' | undefined;
  /** 月档周末（六/日）数字用 `color.weekend` 上色（Apple 月格周末红）。默认 false，web 不变。 */
  readonly weekendAccent?: boolean;
  /** 月格数字下显示农历日名（Apple 月格）。默认 false，web 不变。 */
  readonly showLunar?: boolean;
  /**
   * 月格里的任务条**按象限着色**（不是按"是否逾期/完成"）。
   *
   * 用途：一眼看出"这周是不是全在救火"。hepta 的四象限与日历是同一批任务的
   * 两种投影，滴答里它们是两个互不相识的模块 —— 这是结构上能做到、别家做不到的一格。
   *
   * ⚠️ 默认 `false`：不传的调用点（web）行为逐字节不变。
   * ⚠️ 逾期仍然优先用 `danger` —— 那是"要注意"，不是分类。
   */
  readonly colorByQuadrant?: boolean;
  /**
   * 按**任务所属清单/文件夹的颜色**给月格任务条上强调色（web 用它做"彩色日历"）。
   * 返回 `TokenName`（如 `color.category-3`）= 这条的色条用该 token；`undefined` = 默认。
   * ⚠️ 默认不传 ⇒ 逐字节不变；逾期/完成仍优先（它们是状态，不是分类）。
   */
  readonly barAccentOf?: ((task: Task) => TokenName | undefined) | undefined;
  /**
   * 周次不占左侧独立竖槽，改为画在**每周第一格**的右上角（与日期数字同一行）。
   *
   * 🔴 默认 `false` = 保持既有"左侧一列"的滴答式排版（移动端在用）。
   *   只有 `true` **且** `labels.weekNumber` 存在时才生效 —— 宿主没给文案时
   *   两种排版都不该凭空多出一个空槽。
   *
   * 为什么需要另一档：Web 的月历卡比手机宽得多，左侧那一列会把 7 天挤窄；
   * 而周次本身是低频信息，塞进第一格右上角仍然"在同一行里说同一件事"。
   */
  readonly inlineWeekNumber?: boolean | undefined;
  /**
   * 今天的日期数字怎么强调：`'text'`（默认，主色字）或 `'circle'`（主色实心圆 + 白字）。
   *
   * 🔴 默认 `'text'` 不是偏好，是**兼容**：现有四端的长相是"选中 = 实心圆、
   *   今天 = 主色字"。`'circle'` 档把强标记让给**今天**（Apple 日历的形状），
   *   此时非今天的选中日改用 `primary-subtle` 圆底 + 主色字，两者仍然分得清 ——
   *   不能出现"今天与选中长得一样"。
   */
  readonly todayHighlight?: 'text' | 'circle' | undefined;
  /**
   * 过去的日子（`cell.date < today`）里的事件条整体淡化。默认 `false`（web/移动端不变）。
   *
   * 淡化用**外层 opacity**，不改条自己的状态色：逾期仍然是 danger，
   * "过去"是时间维度、"逾期"是状态维度，两件事不能互相覆盖。
   */
  readonly fadePastDays?: boolean | undefined;
  /**
   * 事件条外观：`'classic'`（默认）或 `'modern'`。
   *
   * `'modern'` 在条子左侧加一根极细的强调色竖条、圆角更柔和（`radius.md`），
   * 让"彩色日历"在浅底 chip 之外还有一条可扫读的色轴。默认 `'classic'`，
   * 不传的调用点逐字节不变。
   */
  readonly displayStyle?: 'classic' | 'modern' | undefined;
  /** 月/周档是否隐藏重复的选中日清单（Web 使用格内任务条，移动端保留清单）。 */
  readonly showSelectedDayList?: boolean | undefined;
  /** 月档是否填满宿主传下来的可用高度。 */
  readonly fillMonth?: boolean | undefined;
  /** 习惯条目（宿主投影好，`hour=null` 落全天带），仅在日档透传；行由宿主 `renderHabitEntry` 画。 */
  readonly habitEntries?: readonly { id: string; hour: number | null }[] | undefined;
  readonly renderHabitEntry?: ((id: string) => React.ReactNode) | undefined;
  /**
   * 公共事实的"休 / 班"标记（W4b，ADR-0052 §2.6 点名的那条缝）。
   *
   * 🔴 **默认 `undefined` ⇒ 一个节点都不画**，不是"画成看不见的"。这条通道的内容由
   * 部署方录入，自托管实例很可能什么都没有；宿主不接它的时候日历必须与今天逐字一样
   * （这也是 ADR 选"给共享组件加默认值等于原值的可选 prop"而不是新开注入点的理由）。
   *
   * 返回 `'off'`（这一天休息）/ `'work'`（这一天补班）/ `undefined`（这天没有说法）。
   */
  readonly dayMarker?: ((date: LocalDate) => CalendarDayMarker | undefined) | undefined;
  /**
   * 上面那个标记**怎么写**（`休` / `班` 那一档字，由宿主的词条表给）。
   *
   * ⚠️ 只给 `dayMarker` 而不给词表时标记退化成一颗色点，而"用颜色说话"违反 AGENTS §5
   *    那条不许只靠颜色表达状态的立场。宿主两个都要给；这条写在判据里（见
   *    `apps/web/tests/calendar-view.spec.tsx` 同族的 ui 侧判据）。
   */
  readonly dayMarkerLabels?: Readonly<{ off: string; work: string }> | undefined;
  /**
   * 日历的**第二个日期数据源**（批次二 W6）：倒数日 / 纪念日。
   *
   * 🔴 **默认 `undefined` ⇒ 一条都不画**。这块板子原本只有一个源
   * （`groupTasksByDueDate` 里那句 `if (task.dueDate === undefined) continue;`），
   * 而倒数日**没有 `dueDate` 这个字段** —— 宿主不传它，倒数日在日历上就是零存在，
   * 传了才有。判据不是"共享组件支持了"，是**宿主真的传了**（见
   * `apps/web/tests/calendar-event-source.spec.tsx` 与 `e2e/tests/countdown-calendar.spec.ts`）。
   *
   * ⚠️ 传**全量活的事件**（未归档、未删除），不要预先按可见月筛：
   *   哪几天落在这一屏由 `groupEventsByOccurrence` 算，宿主筛一遍就是第二份数学。
   */
  readonly events?: readonly CountdownEvent[] | undefined;
  /**
   * 上面那些条**怎么写**（"还有 N 天 / 就是今天 / 已经 N 天"那一档字，宿主的词条表给）。
   *
   * ⚠️ 不给时倒数日那一行只剩标题 —— 与 `dayMarkerLabels` 同一条理由：
   *   共享层不 import i18n（会拖进第二份 React），而"看不出这是个好日子"
   *   是能被测出来的，不是靠约定。
   */
  readonly eventLabels?: CalendarEventBarLabels | undefined;
  /**
   * 注入点（Web 专用，移动端不传 ⇒ 默认逐字节不变）：把**每一个日格**外面包一层。
   *
   * 🔴 存在的唯一理由与 `packages/ui/src/task-list/TaskList.tsx` 的 `renderRowWrapper`
   *    同一条：**拖放库是 DOM 库**（`@dnd-kit/core` 的 `useDroppable` 要一个真实 DOM 节点），
   *    装进共享层等于让 iOS/鸿蒙去解析 DOM。所以"日格是不是投放目标"由宿主说了算，
   *    共享层只把"这个格子的节点"交出去。宿主不传 ⇒ 直接返回原节点，**零改动**。
   *
   * `date` 是这一格的本地日历日，`node` 是原来的 `DayCell`。返回值会替换 `node`
   * 成为那一格在网格里的元素。
   */
  readonly renderDayCellWrapper?: ((date: LocalDate, node: React.ReactNode) => React.ReactNode) | undefined;
  /**
   * 注入点（Web 专用）：把**每一根任务条**外面包一层（拖拽源）。
   *
   * 与 `renderDayCellWrapper` 成对：本层不认识拖拽，只把 `bar` 与它原来的节点交出去。
   * ⚠️ 倒数日条与跨天排期条也在 `bar` 里 —— 它们该不该可拖由**宿主**判定
   *    （`bar.event` / `bar.span`），共享层不替宿主决定。
   */
  readonly renderBarWrapper?: ((bar: CalendarCellBar, node: React.ReactNode) => React.ReactNode) | undefined;
  /**
   * 注入点（Web 专用）：日档里**每条任务行**包一层（拖拽源）—— 透传给 `CalendarDayBoard.renderRowWrapper`。
   * 移动端不传 ⇒ 日档逐字节不变。
   */
  readonly renderDayTaskRowWrapper?: ((row: TaskRow, node: React.ReactNode) => React.ReactNode) | undefined;
  /**
   * 注入点（Web 专用）：日档里**每个小时行**包一层（投放目标）。`hour` 是 0–23。
   */
  readonly renderHourRowWrapper?: ((hour: number, node: React.ReactNode) => React.ReactNode) | undefined;
  readonly onSelectSlot?: ((day: LocalDate, time: LocalTime) => void) | undefined;
  readonly activeSlot?: { readonly day: LocalDate; readonly time: LocalTime } | undefined;
  readonly renderSlotWrapper?: ((hour: number, minute: number, node: React.ReactNode) => React.ReactNode) | undefined;
  readonly renderAllDayWrapper?: ((node: React.ReactNode) => React.ReactNode) | undefined;
  /** 多周档：连续渲染 N 周（从 cursor 所在周的周一开始），不传则走标准 month/week 网格。 */
  readonly multiWeekCount?: number | undefined;
}

/**
 * `fadePastDays` 那一档的淡化强度。
 *
 * 🔴 设计系统没有"过去日期"的 opacity token（`state.*-opacity` 是交互态，
 *   不是时间态），所以这里只能是**一个有名字的常量**，不许散落在样式里。
 *   0.52 是产品口径：还能读清标题，但明显退到"这是已经过去的一天"。
 *   要调只改这一处。
 */
const FADE_PAST_OPACITY = 0.52;

/**
 * 月历里的一个格子。
 *
 * ⚠️ 单独提出来是为了不让它随主组件重渲染而重新挂载 ——
 * 内联定义组件会让 React 每次渲染都当成一个**新类型**，
 * 于是 42 个格子的状态与 Pressable 的按下反馈每次都被丢掉。
 */
function DayCell({
  date,
  day,
  inMonth,
  isToday,
  isPast = false,
  isSelected,
  isWeekend = false,
  isWeekendDay = false,
  showLunar = false,
  tone,
  bars,
  hidden,
  labels,
  dayMarker,
  dayMarkerLabels,
  onPress,
  fitHeight,
  renderBarWrapper,
  todayHighlight = 'text',
  fadePastDays = false,
  displayStyle = 'classic',
  inlineWeekNumber = false,
  weekNumber,
  columnIndex = 0,
}: {
  date: LocalDate;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isPast?: boolean;
  isSelected: boolean;
  isWeekend?: boolean;
  /** 周六/周日背景浅色调与虚线分隔（保持柔和浅色系）。 */
  isWeekendDay?: boolean;
  /** 数字下方显示农历日名（Apple 月格）。默认 false（web 不变）。 */
  showLunar?: boolean;
  tone: CalendarDayTone;
  bars: readonly CalendarCellBar[];
  hidden: number;
  labels: CalendarBoardLabels;
  dayMarker: CalendarBoardProps['dayMarker'];
  dayMarkerLabels: CalendarBoardProps['dayMarkerLabels'];
  onPress: (date: LocalDate) => void;
  fitHeight: boolean;
  /** 把每根任务条包一层（Web 注入拖拽源；移动端不传 ⇒ 逐字节不变）。 */
  renderBarWrapper?: CalendarBoardProps['renderBarWrapper'];
  /** 今天强调方式（默认 `'text'` = 改动前的长相）。 */
  todayHighlight?: 'text' | 'circle';
  /** 过去的日子里的条整体淡化（默认 false）。 */
  fadePastDays?: boolean;
  /** 条子外观（默认 `'classic'`）。 */
  displayStyle?: 'classic' | 'modern';
  /** 周次是否内联到第一格右上角（默认 false = 左侧独立列）。 */
  inlineWeekNumber?: boolean;
  /** 这一行是当周时，内联周次的文案（只有第一格拿得到）。 */
  weekNumber?: string | undefined;
  /** 所在周行内的列索引（0..6），用于网格分隔线。 */
  columnIndex?: number;
}): React.JSX.Element {
  const tokens = useHeytaTokens();
  const text = useHeytaText();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);

  /*
   * 日期数字的颜色**继续吃 `calendarDayTone`**。圆点撤了，但"逾期这一天要被注意到"
   * 那个信号不能跟着消失 —— 它只是从"格子里一块 4px 的红"挪到"数字本身是红的"，
   * 后者在 3 条任务条都画出来之后反而更准：一格里有红条也有黑条时，
   * 点色说不清这一天整体是什么状态，数字色说的清。
   */
  /**
   * 日期数字的颜色/底色分成两档，**默认那档必须等于改动前**：
   *
   *   · `'text'`（默认）—— 选中 = 实心主色圆 + 白字；今天 = 主色字。
   *   · `'circle'`       —— 今天 = 实心主色圆 + 白字；非今天的选中日 =
   *                        `primary-subtle` 圆底 + 主色字。今天永远比"选中"强一档，
   *                        但两者都带圆底，不会退化成"看不出哪个是今天"。
   *
   * 其余日期继续吃 `calendarDayTone`：逾期红、完成灰、补白弱。
   */
  const toneColor =
    tone === 'danger'
      ? tokens['color.danger']
      : inMonth
        ? tone === 'subtle'
          ? tokens['color.foreground-muted']
          : isWeekend
            ? tokens['color.weekend']
            : tokens['color.foreground']
        : // 补白格（上月/下月）视觉上次要，但**仍然可点** ——
          // "点上月 30 号"是合法意图，把它做成不可点才是意外。
          tokens['color.foreground-subtle'];

  const circleToday = todayHighlight === 'circle';
  const numberColor = circleToday
    ? isToday
      ? tokens['color.on-primary']
      : isSelected
        ? tokens['color.primary']
        : toneColor
    : isSelected
      ? tokens['color.on-primary']
      : isToday
        ? tokens['color.primary']
        : toneColor;
  const numberBackground = circleToday
    ? isToday
      ? tokens['color.primary']
      : isSelected
        ? tokens['color.primary-subtle']
        : 'transparent'
    : isSelected
      ? tokens['color.primary']
      : 'transparent';

  // 读屏时一屏 42 个"数字"没有意义，必须念成一个完整的日期 + 有没有事。
  // 日期本身由宿主的 `dayTitle` 说成当前语言。
  const dayTitle = labels.dayTitle(date);
  const barCount = bars.length + hidden;

  // 公共事实的「休 / 班」（W4b）。判断全在 `calendarDayMarkerView` 里（本包边界：
  // 有分支的逻辑不进组件）。宿主没接 `dayMarker` 时这里恒为 `undefined`
  // ⇒ 下面一个节点都不画，格子与改动前逐字一样。
  const markerView = calendarDayMarkerView(dayMarker?.(date), dayMarkerLabels);
  const [cellHeight, setCellHeight] = useState<number | null>(null);
  // 只在铺满月历时按真实格高分配行数；内容高度模式不反向限制自身。
  const rowHeight = text['row-meta'].lineHeight + tokens['space.1'];
  const availableHeight = cellHeight === null ? null : cellHeight
    - tokens['space.1'] * 2 - tokens['border-width.thin'] - text['numeric-body'].lineHeight
    - (showLunar ? text.caption.lineHeight : 0);
  const slots = !fitHeight
    ? bars.length + (hidden > 0 ? 1 : 0)
    : availableHeight === null ? MAX_CALENDAR_BARS : Math.max(1, Math.floor(availableHeight / rowHeight));
  const visibleCount = Math.min(bars.length, Math.max(0, slots - (barCount > slots ? 1 : 0)));
  const visibleBars = bars.slice(0, visibleCount);
  const hiddenCount = barCount - visibleCount;


  return (
    <Pressable
      onPress={() => onPress(date)}
      onLayout={fitHeight ? (event) => setCellHeight(event.nativeEvent.layout.height) : undefined}
      accessibilityRole="button"
      /* 格子的稳定锚点（R11 批一的判据要按日期取格子；索引会随月份错位而变）。 */
      testID={testIDOf(date)}
      /* 🔴 平铺 `aria-selected`：对象形态的 `accessibilityState` 在 react-native-web 上
         会被**整个丢掉**（`check:rn-aria` 断言 B 拦下的就是这一处）。 */
      aria-selected={isSelected}
      accessibilityLabel={
        (barCount > 0
          ? labels.dayWithTasks({ date: dayTitle, count: barCount })
          : labels.dayNoTasks({ date: dayTitle })) +
        // 标记不进这句就只剩看得见的人知道 —— 没接 dayMarker 时这里拼的是空串。
        // 而词表没给时**不拼**：那颗点不该被念成"圆点"。
        (markerView?.spoken === undefined ? '' : ` ${markerView.spoken}`)
      }
      style={[
        styles.cell,
        {
          minHeight: tokens['touch-target.min'],
          gap: tokens['space.1'],
          borderTopWidth: tokens['border-width.thin'],
          borderLeftWidth: columnIndex === 0 ? 0 : tokens['border-width.thin'],
          borderStyle: isWeekendDay ? 'dashed' : 'solid',
          borderColor: isWeekendDay ? tokens['color.calendar-weekend-border'] : tokens['color.border-subtle'],
          backgroundColor: isWeekendDay ? tokens['color.calendar-weekend-surface'] : undefined,
          borderRadius: 0,
        },
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens['space.1'], flexShrink: 0 }}>
      <View style={{ alignItems: 'center' }}>
      <Text style={[text['numeric-body'], {
        color: numberColor,
        alignSelf: 'flex-start',
        textAlign: 'center',
        minWidth: tokens['space.6'],
        paddingHorizontal: tokens['space.1'],
        borderRadius: tokens['radius.full'],
        /**
         * 🔴 `'text'` 档（默认）逐字节保持 2026-11-15 定下的形状：
         * 选中 = **实心主色圆**，今天（未选中）= 主色字。
         * `'circle'` 档把实心圆让给今天，并补足高度让圆是圆而不是胶囊。
         */
        ...(circleToday
          ? { minHeight: tokens['space.6'], lineHeight: tokens['space.6'] }
          : {}),
        backgroundColor: numberBackground,
      }]}>{day}</Text>
      {showLunar ? (
        <Text style={[text.caption, { color: tokens['color.foreground-subtle'] }]} numberOfLines={1}>
          {lunarDayLabel(date)}
        </Text>
      ) : null}
      </View>
      {markerView === undefined ? null : (
        <Text
          testID={`calendar-day-marker-${date}`}
          numberOfLines={1}
          style={[text.caption, { flex: 1, color: tokens[markerView.colorToken] }]}
        >
          {markerView.text}
        </Text>
      )}
      {inlineWeekNumber && weekNumber !== undefined ? (
        <Text
          testID={`${testIDOf(date)}-week`}
          numberOfLines={1}
          style={[text.caption, { color: tokens['color.foreground-subtle'], marginStart: 'auto' }]}
        >
          {weekNumber}
        </Text>
      ) : null}
      </View>
      {/*
        任务条（R11 批一）。原来是 4px 圆点，**格子里没有一个字可读**。
        每条 = 一根 3px 的状态色条 + 标题一行。三处刻意的选择：

        · **`numberOfLines={1}` + 不画省略号以外的东西**：标题超长时 RN 会截成
          "评审登录页…"。这与"被裁一半"是两件事 —— 前者读得出"这里有一条"，
          后者读不出。判据是那条几何断言（任何条的底边都在格子内）。
        · **选中态下不换了文字颜色就看不见**：整格变主蓝底时，条的左侧色条
          改成 `on-primary` 半透明，标题保持 `on-primary`。
        · **`+N` 只在真的有隐藏条时出现**：`hidden` 由 `calendarCellBars` 从数据算，
          所以"3 条 + +0"这种废话在结构上写不出来。
      */}
      {visibleBars.map((bar) => {
        const strong = bar.overdue
          ? tokens['color.danger']
          : bar.done
            ? tokens['color.foreground-subtle']
            : bar.accent === undefined
              ? tokens['color.primary']
              : (tokens[bar.accent] as string);
        /* 滴答式彩色块 chip：绝对定位的 strong 色层 + 低 opacity 做浅底，文字用同色。 */
        const barRadius = displayStyle === 'modern' ? tokens['radius.md'] : tokens['radius.sm'];
        const barTestID = `${testIDOf(date)}-${bar.event === true ? 'event' : 'bar'}`;
        const node = (
        <View
          key={bar.id}
          /* 🔴 倒数日那条**换名字**（`-event` 而不是 `-bar`）：判据要能单独问
             "这格里有没有那个日子"。共用一个名字的话，"宿主没接第二个源"
             会被"任务条画出来了"读成通过 —— 那条"默认值等于原行为的可选 prop
             会把没接伪装成做完了"的教训（§9.1）就是这么个形状。 */
          testID={barTestID}
          style={[
            styles.bar,
            {
              gap: tokens['space.1'],
              // 选中格已经使用 primary-subtle；任务条需要独立的 surface 层，
              // 否则选中日期里的任务条会与格子背景融合，只剩状态色条和文字。
              paddingHorizontal: tokens['space.1'],
              overflow: 'hidden',
              borderRadius: barRadius,
              /**
               * 🔴 `fadePastDays` 只淡化**外层**（连标题一起），不改状态色：
               * 逾期仍然是 danger —— "过去"是时间、"逾期"是状态，两件事不能互相覆盖。
               */
              ...(fadePastDays && isPast ? { opacity: FADE_PAST_OPACITY } : {}),
              marginLeft:
                bar.span === 'middle' || bar.span === 'end' ? -tokens['space.1'] : undefined,
              marginRight:
                bar.span === 'middle' || bar.span === 'start' ? -tokens['space.1'] : undefined,
              borderTopLeftRadius:
                bar.span === 'middle' || bar.span === 'end' ? 0 : barRadius,
              borderBottomLeftRadius:
                bar.span === 'middle' || bar.span === 'end' ? 0 : barRadius,
              borderTopRightRadius:
                bar.span === 'middle' || bar.span === 'start' ? 0 : barRadius,
              borderBottomRightRadius:
                bar.span === 'middle' || bar.span === 'start' ? 0 : barRadius,
            },
          ]}
        >
          <View style={[styles.barTint, { backgroundColor: strong, borderRadius: barRadius }]} pointerEvents="none" />
          {/*
            `'modern'` 档左侧那根极细强调色竖条。色取自同一条 `strong` ——
            所以"按清单上色 / 象限上色 / 逾期红"都会自动反映到这条色轴上，
            不新增第二个配色判断。
          */}
          {displayStyle === 'modern' ? (
            <View
              testID={`${barTestID}-strip`}
              pointerEvents="none"
              style={{
                width: tokens['border-width.thick'],
                alignSelf: 'stretch',
                borderRadius: tokens['radius.full'],
                backgroundColor: strong,
              }}
            />
          ) : null}
          {/*
            重复任务的小循环标识（2026-11-25）。`icon.xs` 是"极小"那一档：
            它要和一行 12px 的标题同高，不能把条子撑高。纯装饰 ——
            标题已经说了"这条是什么"，读屏再念一遍"循环"是噪声。
          */}
          {bar.kind === 'repeat' ? (
            <HeytaIcon
              data={Repeat}
              size={tokens['icon.xs']}
              color={strong}
              testID={`${barTestID}-repeat`}
            />
          ) : null}
          <Text
            numberOfLines={1}
            /* 🔴 标题**自己带一个 testID**：RN-web 里 `Text` 和 `View` 都渲染成 `<div>`，
               判据要是靠"条里第一个 div"会正好抓到那根**没有字的色条**，
               量到的颜色跟"字读不读得出"毫无关系（这条真错过一次）。 */
            testID={`${barTestID}-title`}
            style={[
              text['row-meta'],
              styles.barTitle,
              {
                color: strong,
              },
            ]}
          >
            {bar.title}
          </Text>
        </View>
        );
        // 宿主不传 ⇒ 返回原节点（移动端与任何未接拖拽的调用点逐字节不变）。
        return (
          <React.Fragment key={bar.id}>
            {renderBarWrapper === undefined ? node : renderBarWrapper(bar, node)}
          </React.Fragment>
        );
      })}
      {hiddenCount > 0 ? (
        <Text
          numberOfLines={1}
          accessibilityLabel={labels.moreTasks === undefined ? undefined : labels.moreTasks(hiddenCount)}
          testID={`${testIDOf(date)}-more`}
          style={[
            text['row-meta'],
            { color: tokens['color.foreground-muted'] },
          ]}
        >
          {`+${hiddenCount}`}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** 格子的 testID 后缀用日期本身，不用索引 —— 索引会随月份错位而变。 */
const testIDOf = (date: LocalDate): string => `calendar-cell-${date}`;

/**
 * 象限 → 色条 token。用 `QUADRANT_META` 的 `tokenPrefix`（`quadrant-1..4`），
 * 与四象限屏同一套色 —— 两处各写一份颜色就会漂。
 */
const QUADRANT_ACCENT: Record<Quadrant, TokenName> = {
  [Quadrant.UrgentImportant]: 'color.quadrant-1',
  [Quadrant.ImportantNotUrgent]: 'color.quadrant-2',
  [Quadrant.UrgentNotImportant]: 'color.quadrant-3',
  [Quadrant.Neither]: 'color.quadrant-4',
};

export function CalendarBoard({
  tasks,
  today,
  cursor,
  selected,
  onCursorChange,
  onSelect,
  onPickMonth,
  onToday,
  onToggleTask,
  onOpenTask,
  busyTaskId,
  labels,
  testID = 'calendar-board',
  toolbar = 'inline',
  view = 'month',
  now,
  boardAppearance,
  weekendAccent,
  showLunar,
  toolbarTrailing,
  hideToolbarTitle,
  colorByQuadrant = false,
  barAccentOf,
  inlineWeekNumber = false,
  todayHighlight = 'text',
  fadePastDays = false,
  displayStyle = 'classic',
  showSelectedDayList = true,
  fillMonth = false,
  habitEntries,
  renderHabitEntry,
  dayMarker,
  dayMarkerLabels,
  events,
  eventLabels,
  renderDayCellWrapper,
  renderBarWrapper,
  renderDayTaskRowWrapper,
  renderHourRowWrapper,
  onSelectSlot,
  activeSlot,
  renderSlotWrapper,
  renderAllDayWrapper,
  multiWeekCount,
}: CalendarBoardProps): React.JSX.Element {
  const tokens = useHeytaTokens();
  const text = useHeytaText();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);

  // 🔴 周视图是**一行**，不是"把六行里的一行挑出来"：`weekGrid` 的 `inMonth`
  //    跟着锚点日走，而 `monthGrid` 的跟着显示月走（两者理由见 `@heyta/domain`）。
  //    多周视图（`multiWeekCount`）从 cursor 所在周的周一开始，按 7 天切分成 N 行。
  const weeks = useMemo<MonthGridCell[][]>(() => {
    if (multiWeekCount !== undefined && multiWeekCount > 0) {
      const cells = multiWeekGrid(cursor, multiWeekCount);
      const rows: MonthGridCell[][] = [];
      for (let i = 0; i < cells.length; i += DAYS_PER_WEEK) {
        rows.push(cells.slice(i, i + DAYS_PER_WEEK));
      }
      return rows;
    }
    return view === 'week' ? [weekGrid(cursor)] : monthGrid(cursor);
  }, [cursor, multiWeekCount, view]);
  const calendarTasksByDate = useMemo(() => {
    const first = weeks[0]?.[0]?.date;
    const lastWeek = weeks[weeks.length - 1];
    const last = lastWeek?.[lastWeek.length - 1]?.date;
    if (first === undefined || last === undefined) return new Map<LocalDate, Task[]>();
    return groupTasksByCalendarDate(tasks, first, last);
  }, [tasks, weeks]);
  /**
   * 周次只在月视图有意义：那一列就是"第几周"，而周视图整屏只有**一个**周。
   *
   * 两档是互斥的：`inlineWeekNumber` 把周次从左侧竖槽挪进**每周第一格**右上角。
   * 只有"要求内联 + 宿主真的给了文案"时竖槽才撤 —— 否则会撤掉一列却没有替代品。
   */
  const inlineWeek = view === 'month' && inlineWeekNumber && labels.weekNumber !== undefined;
  const showWeekNumberColumn =
    view === 'month' && labels.weekNumber !== undefined && !inlineWeek;

  /**
   * 倒数日摊到**这一屏看得见的区间**上（W6）。
   *
   * 🔴 区间取自 `weeks` 的首格与末格，不是"游标那个月的 1 号到月末"：
   *   月历是 6 行 42 格，含上月与下月的补白格，而那些格子**照样可点、照样该显示**。
   *   按整月算的话，"5 月 3 日"那条纪念日在 10 月那屏的补白列里不会出现 ——
   *   少画的是**看得见的格子**，这种缺陷只有对着屏幕才看得出来。
   *
   * ⚠️ `events` 没给 ⇒ 整块是 `undefined`，一次投影都不做（不是"投影成空"）。
   */
  const eventsByDate = useMemo(() => {
    if (events === undefined) return undefined;
    const first = weeks[0]?.[0]?.date;
    const lastWeek = weeks[weeks.length - 1];
    const last = lastWeek?.[lastWeek.length - 1]?.date;
    if (first === undefined || last === undefined) return undefined;
    return groupEventsByOccurrence(events, today, first, last);
  }, [events, today, weeks]);
  const dayTasks = calendarTasksByDate.get(selected) ?? [];
  /**
   * 选中那天的倒数日（W6）。
   *
   * 🔴 **必须与格子同源**：格子里画了一条「妈妈生日 · 还有 3 天」，点进那一天却
   * 得到「0 件 · 这天没有安排」，读起来就是"点错了"或"数据没了"。而这块的
   * 数据**已经在 `eventsByDate` 里**（`selected` 一定落在可见网格里，
   * `pickDay` 会把游标跟过去），所以这里只是**同一次投影的第二个消费者**，
   * 不是第二份数学 —— 再走一遍 `eventOccurrencesInRange` 才会真的漂。
   */
  const dayEvents = eventsByDate?.get(selected) ?? [];
  /**
   * 日档那一屏的倒数日（W6）。
   *
   * 🔴 取的是**游标**那天，不是 `selected`：日档渲染的全是游标（`day={cursor}`，
   * 理由见下面那一处），跟着 selected 走就会在宿主没同步两者时画出
   * "标题写 3 号、带里是 5 号的日子"。
   * ⚠️ 游标那天一定在 `eventsByDate` 的区间里（`monthGrid(cursor)` 覆盖整月），
   *   所以这里仍是**同一次投影的第三个消费者**，没有第二份日期算术。
   */
  const dayBoardEvents = eventsByDate?.get(cursor) ?? [];
  /**
   * 年档 12 张月卡里**有倒数日的那些天**（W6）。
   *
   * 🔴 只在 `view === 'year'` 时算：年档的区间是**整年**，把每条重复规则展开 365 天
   *   是一份真实的开销，挂在月档/周档每次渲染上都算"为了没画的东西付账"。
   * 传出去的是**日期集合**而不是事件 —— 年档一格只有一个点，没有标题也没有天数可写。
   */
  const yearEventDates = useMemo<ReadonlySet<LocalDate> | undefined>(() => {
    if (events === undefined || view !== 'year') return undefined;
    const { from, to } = yearRangeOf(cursor);
    return new Set(groupEventsByOccurrence(events, today, from, to).keys());
  }, [events, today, cursor, view]);

  /**
   * 点某一天。
   *
   * 🔴 **必须同时把游标跟过去**：否则选了"上月 30 号"却还停在本月，
   * 下面列出的日子在网格里根本看不到 —— 用户会以为点错了。
   * 跟去哪里由档位决定：**月**档跟到"那个月的 1 号"（游标的表示），
   * **周与日**档跟到**那一天本身** —— 游标的约定是"这一段里的任意一天"，
   * 而日档那一段只有一天。跟到 `startOfMonth` 会把画面跳到月初，正是这条规则要防的事。
   */
  const pickDay = useCallback(
    (date: LocalDate) => {
      onSelect(date);
      // 🔴 归一化规则用 `calendarCursorFor`（`model.ts`），这里**不再写一遍**：
      //   同一条判断落在"共享板 + 两个宿主"三处，就是 §3.5 说的同形状的第二次。
      onCursorChange(calendarCursorFor(view, date));
    },
    [onSelect, onCursorChange, view],
  );

  return (
    <View style={styles.root} testID={testID}>
      {/* ── 日档（R11 批四）与年档（R13）：整屏换一块板，共用同一格工具栏 ──────
          日档：一天摊开成**全天带 + 24 小时轴**，形状由产品负责人 2026-10-03 的截图拍板。
          年档：12 张缩略月卡，见 `CalendarYearBoard` 文件头。
          🔴 这两档**都不画**下面那两块（当天标题 + 当天清单）：标题在工具栏里，
          而"当天清单"在日档已被摊开成带与轴、在年档根本不属于这一屏 ——
          留着就是同一屏两份当天的账。
          工具栏**照旧要**：`‹ ›` 与「今天」是这两档唯一的移动入口（配合宿主的
          横向拖拽），而移动端是 `toolbar='inline'`，撤掉卡片就等于撤掉导航。
          ⚠️ 那一格的 testID 是 `${view}-card`：日档那条判据钉的是 `-day-card`，
             合并成一个分支后它必须**逐字节还是那个名字** —— 所以这里让 `view` 直接拼，
             不另起一套命名（改名不是本次重构的目的，去掉第三份重复才是）。 */}
      {view === 'day' || view === 'year' ? (
        <>
          {toolbar === 'external' ? null : (
            <View style={[styles.card, styles.dayToolbarCard]} testID={`${testID}-${view}-card`}>
              <CalendarToolbar
                cursor={cursor}
                onCursorChange={onCursorChange}
                onToday={onToday}
                labels={labels}
                view={view}
                trailing={toolbarTrailing}
                {...(hideToolbarTitle === undefined ? {} : { hideTitle: hideToolbarTitle })}
              />
            </View>
          )}
          {view === 'year' ? (
            <CalendarYearBoard
              tasks={tasks}
              /* 年档也要认得这一天：否则切到年视图，整年那些纪念日一个点都不画。 */
              eventDates={yearEventDates}
              today={today}
              // 🔴 与日档同一条理由：年档渲染的也是**游标**（`‹ ›` / 滚轮写的都是它）。
              year={cursor}
              onPickMonth={onPickMonth}
              labels={labels}
              testID={`${testID}-year`}
            />
          ) : (
            <CalendarDayBoard
              tasks={tasks}
              /* 倒数日（W6）：日档也要有，否则"切到日视图，那条纪念日就凭空消失"。 */
              events={dayBoardEvents}
              eventLabels={eventLabels}
              // 🔴 日档渲染的是**游标**：`‹ ›`、滚轮、横向拖拽写的都是游标，
              //   渲染 selected 的话宿主一旦没同步，箭头就"点了没反应"。
              //   宿主侧那条"游标与选中同一天"由 `cursorFor` / `setCursor` 保证
              //   （见 `apps/web/src/features/calendar/store.ts`）。
              day={cursor}
              now={now}
              onToggleTask={onToggleTask}
              onOpenTask={onOpenTask}
              busyTaskId={busyTaskId}
              labels={labels}
              {...(habitEntries === undefined ? {} : { habitEntries })}
              {...(renderHabitEntry === undefined ? {} : { renderHabitEntry })}
              {...(boardAppearance === undefined ? {} : { appearance: boardAppearance })}
              {...(renderDayTaskRowWrapper === undefined ? {} : { renderRowWrapper: renderDayTaskRowWrapper })}
              {...(renderHourRowWrapper === undefined ? {} : { renderHourRowWrapper })}
              {...(onSelectSlot === undefined ? {} : { onSelectSlot })}
              {...(activeSlot === undefined ? {} : { activeSlot })}
              {...(renderSlotWrapper === undefined ? {} : { renderSlotWrapper })}
              {...(renderAllDayWrapper === undefined ? {} : { renderAllDayWrapper })}
              testID={`${testID}-day`}
            />
          )}
        </>
      ) : (
        <>
          {/* ── 月历 ─────────────────────────────────────────────
              🔴 这张卡片有**自己的 testID**：宿主需要区分"指针在月历网格上"与
              "在下面那份当天清单上"。Web 的滚轮翻月只在卡片内接管滚轮，
              清单那一块仍要能正常滚页（见 `apps/web/.../useWheelMonthNav.ts`）。 */}
          <View
            testID={`${testID}-month-card`}
            style={[styles.monthCard, fillMonth ? styles.monthCardFill : null, boardAppearance === 'flat' ? styles.flatCard : null]}
          >
        {/*
          工具栏（`‹ 2026年10月 ›  今天`）。**同一份组件、两种摆位**：
          默认画在卡片里（移动端没有页头插槽），Web 传 `toolbar="external"`
          让宿主把它挂进 `header.ht-header`（见 `CalendarToolbar.tsx` 文件头）。
        */}
        {toolbar === 'external' ? null : (
          <CalendarToolbar
            cursor={cursor}
            onCursorChange={onCursorChange}
            onToday={onToday}
            labels={labels}
            view={view}
            trailing={toolbarTrailing}
            {...(hideToolbarTitle === undefined ? {} : { hideTitle: hideToolbarTitle })}
          />
        )}

        {/* 列头顺序**必须**与 `monthGrid` 的周一开头一致（见 `labels.weekdays`）。
            写反了不会报错，只会让整个日历**整体错位一格**。
            今天所在的那一列，列头用主色 —— 滴答同款（"今天为蓝色，其余灰"）。 */}
        <View style={styles.weekRow}>
          {showWeekNumberColumn ? <View style={styles.weekNumCell} /> : null}
          {labels.weekdays.map((label, i) => (
            <View
              key={`wd-${i}`}
              style={[
                styles.weekCell,
                i >= 5
                  ? {
                      backgroundColor: tokens['color.calendar-weekend-surface'],
                      borderLeftWidth: i === 5 ? tokens['border-width.thin'] : 0,
                      borderStyle: 'dashed',
                      borderColor: tokens['color.calendar-weekend-border'],
                    }
                  : null,
              ]}
            >
              <Text
                style={[
                  text['row-meta'],
                  {
                    color:
                      today !== undefined && isoWeekday(today) - 1 === i
                        ? tokens['color.primary']
                        : weekendAccent === true && i >= 5
                          ? tokens['color.weekend']
                          : tokens['color.foreground-subtle'],
                  },
                ]}
              >
                {label}
              </Text>
            </View>
          ))}
        </View>

        {weeks.map((week) => (
          <View
            key={week[0]!.date}
            style={[
              styles.weekRow,
              styles.weekRowBody,
              // 🔴 2026-10-17 修：`weekRowFill` 是 `flexGrow: 1` —— 它让这一行随视口长高。
              // `fillMonth` 的契约只讲**月档**（见 prop 文档），而宿主无条件传 `true`，
              // 于是**周档**那一行也跟着长高，判据 `calendar-week.spec.ts:114`
              //（"那一行**不许**随视口长高"）当场红。⇒ 周档这一行不再吃 `weekRowFill`。
              fillMonth && view !== 'week' ? styles.weekRowFill : null,
            ]}
          >
            {/* 周次列（滴答式"31周"）：宿主给格式化，周一是网格开头，
                同一行任何一天的 ISO 周数都相同 —— 取第一天的即可。 */}
            {showWeekNumberColumn ? (
              <View style={styles.weekNumCell}>
                <Text
                  style={[text.caption, { color: tokens['color.foreground-subtle'] }]}
                  numberOfLines={1}
                >
                  {/* `?.` 不是防御：`showWeekNumberColumn` 这个**布尔**不会帮 TS 收窄
                      `labels.weekNumber`，写 `labels.weekNumber(...)` 编译不过。 */}
                  {labels.weekNumber?.(week[0]!.date)}
                </Text>
              </View>
            ) : null}
            {week.map((cell, idx) => {
              const cellTasks = calendarTasksByDate.get(cell.date) ?? [];
              const { bars, hidden } = calendarCellBars(
                cellTasks,
                today,
                cell.date,
                // 档位决定"这一格画得下几条"（理由见常量本身）。
                //
                // 🔴 2026-10-17 修：原来这里是 `fillMonth ? 不设上限 : (周档 ? 6 : 月档上限)`，
                // 而 `fillMonth` 的契约（见它的 prop 文档）**只讲月档** ——
                // 宿主 `CalendarView.tsx` 无条件传 `true`，于是**周档**也走了"不设上限"那一支：
                // 现量那一格画了 8 条（上限常量是 6）。判据 `calendar-week.spec.ts:165`
                //（"超出上限的折成 +N"）钉的就是这条上限。
                // ⇒ 先把**周档**钉回它自己的常量，`fillMonth` 只再对月档（非周档）生效。
                view === 'week'
                  ? MAX_WEEK_CALENDAR_BARS
                  : fillMonth
                    ? cellTasks.length + (eventsByDate?.get(cell.date)?.length ?? 0)
                    : MAX_CALENDAR_BARS,
                eventsByDate?.get(cell.date),
                eventLabels,
                colorByQuadrant && now !== undefined && barAccentOf !== undefined
                  ? { now, accentOf: barAccentOf }
                  : colorByQuadrant && now !== undefined
                    ? { now }
                    : barAccentOf !== undefined
                      ? { accentOf: barAccentOf }
                      : undefined,
              );
              const dayCell = (
                <DayCell
                  key={cell.date}
                  date={cell.date}
                  day={Number(cell.date.slice(8, 10))}
                  inMonth={cell.inMonth}
                  isToday={cell.date === today}
                  isPast={cell.date < today}
                  isSelected={cell.date === selected}
                  isWeekend={weekendAccent === true && isoWeekday(cell.date) >= 6}
                  isWeekendDay={isoWeekday(cell.date) >= 6}
                  showLunar={showLunar === true}
                  tone={calendarDayTone(cellTasks, today, cell.date)}
                  bars={
                    colorByQuadrant
                      ? bars.map((bar) => {
                          if (bar.quadrant === undefined || bar.overdue || bar.done) return bar;
                          return { ...bar, accent: QUADRANT_ACCENT[bar.quadrant] };
                        })
                      : bars
                  }
                  hidden={hidden}
                  /*
                   * 🔴 2026-10-17 修：`fitHeight` 让 `DayCell` **按量到的格高**再切一刀
                   * （`DayCell` 里 `slots = floor(availableHeight / rowHeight)`）——
                   * 那是**月档网格**要的（格子高度决定画得下几条）。
                   * 周档不是这个形状：那一行按设计**不随视口长高**（见 `weekRowBody` 那段
                   * 现成的结论），于是量出来的高度只放得下 4 条，而它的上限是
                   * `MAX_WEEK_CALENDAR_BARS = 6` ⇒ 现量"画了 4 条、上限 6"，
                   * 判据 `calendar-week.spec.ts:165` 红。
                   * ⇒ 周档不吃这一刀：`bars` 已经由 `calendarCellBars` 按档位上限切好，
                   * `DayCell` 原样画完并把余量交给 `+N`。
                   */
                  fitHeight={fillMonth && view !== 'week'}
                  labels={labels}
                  dayMarker={dayMarker}
                  dayMarkerLabels={dayMarkerLabels}
                  onPress={pickDay}
                  renderBarWrapper={renderBarWrapper}
                  todayHighlight={todayHighlight}
                  fadePastDays={fadePastDays}
                  displayStyle={displayStyle}
                  inlineWeekNumber={inlineWeek}
                  weekNumber={
                    inlineWeek && cell === week[0] && labels.weekNumber !== undefined
                      ? labels.weekNumber(cell.date)
                      : undefined
                  }
                  columnIndex={idx}
                />
              );
              // 宿主不传 ⇒ 直接返回原格子（移动端与任何未接拖拽的调用点不变）。
              return renderDayCellWrapper === undefined ? (
                dayCell
              ) : (
                <React.Fragment key={cell.date}>{renderDayCellWrapper(cell.date, dayCell)}</React.Fragment>
              );
            })}
          </View>
        ))}
      </View>

      {showSelectedDayList ? (
        <>
          {/* ── 选中那天的清单（移动端兼容段） ───────────────────── */}
      <View style={styles.dayHeader}>
        <HeytaIcon data={CalendarDays} size={tokens['icon.sm']} color={tokens['color.foreground-muted']} />
        <Text style={[text['section-title'], styles.dayTitle]} testID={`${testID}-day-title`}>
          {labels.dayTitle(selected)}
        </Text>
        {/*
          🔴 2026-11-15：**空的时候不画这个数字**。

          原来它无条件画一个裸数字（真机上就是「11月15日 星期日 …… 0」）：
          没有单位、没有标签，读者要猜它是任务数还是别的；而空态那行
          「这一天没有到期的任务。」已经在同一屏说了同一件事 —— 数字是重复的，
          而且是最难读的那种重复（一个 0 单独浮在右边）。

          有内容时才画，并带上单位「项」。
        */}
        {dayTasks.length + dayEvents.length === 0 ? null : (
          <Text style={[text['row-meta'], { color: tokens['color.foreground-muted'] }]}>
            {/* 这一天**有几条**，两个源都算：只数任务的话，格子里那条倒数日
                在这个数字上就凭空消失了（而下面已经给它留了行）。 */}
            {labels.dayCount(dayTasks.length + dayEvents.length)}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.daySection,
          /*
           * 空的那天**不套白框卡片**：一行提示即可（对照滴答，空态不是一张大卡）。
           * 有内容时仍走 `card`（列表在卡里、能多看几条）。
           */
          dayTasks.length === 0 && dayEvents.length === 0
            ? styles.daySectionEmpty
            : boardAppearance === 'flat'
              ? styles.flatCard
              : styles.card,
        ]}
        testID={`${testID}-day-section`}
      >
        {dayTasks.length === 0 && dayEvents.length === 0 ? (
          // 🔴 空态走**共享那一个实现**（`check:empty-state` 的判据 3：
          // 新的空态不许在视图里手写）。这里只是把宿主的文案转交进去。
          /*
           * 🔴 2026-11-15：`size="line"` —— **空的那天不该占一张大卡**。
           *
           * 原来走默认档（`page`）：一张约 600px 高的白卡，中间一行字
           * 「这一天没有到期的任务。」，把月历下面整屏都吃掉了。
           * 而月历本身才是这一屏的主体 —— 空一天是**常态**，不是页面级空态。
           *
           * `line` 档就是为这一格准备的：一行辅助文字（`row-meta` + `foreground-subtle`），
           * 不画图标、不画插画（`model.ts` 的注释写明"除 `page` 外不放图标"）。
           */
          <EmptyState size="line" title={labels.dayEmpty} testID={`${testID}-day-empty`} />
        ) : (
          <>
            {dayTasks.length === 0 ? null : (
              <TaskList
                tasks={dayTasks}
                // 🔴 日历格那一档（§4.2 的判据）。**不要**改成 comfortable：
                // 那样这一页的行会比其他列表高一大截，而"同一行在不同容器里不同高度"
                // 正是 density 这一档要消灭的东西。
                density="minimal"
                onToggleTask={onToggleTask}
                onOpenTask={onOpenTask}
                busyTaskId={busyTaskId ?? null}
                labels={labels.taskRow}
                testID={`${testID}-day-list`}
              />
            )}
            {/*
              倒数日行（W6）。排在任务**下面**是刻意的：任务是"今天要做的"，
              倒数日是"这一天为什么值得记"，把后者排在前面会让人以为它是待办。
              🔴 JSX 只有一份（`CalendarEventRow`）—— 日档那条「全天」带要的是同一行，
              各写一份就是"同一行在不同容器里不同高度"，正是本目录文件头那条
              「不是三份 JSX」要拦的事。日期算术与措辞也都不在这一层（`model.ts`）。
            */}
            {dayEvents.map((event) => (
              <CalendarEventRow
                key={event.id}
                event={event}
                labels={eventLabels}
                testID={`${testID}-day-event-${event.id}`}
              />
            ))}
          </>
        )}
      </View>
        </>
      ) : null}
        </>
      )}

      {/*
        页脚那颗「回到今天」。**只在工具栏没有它的时候**才画。
        🔴 同一屏两个「回到今天」是"同一件事两个入口"（本轮 UX 审计刚在别处修掉一类），
        而它不能直接删：移动端**没传 `onToday`**，那里页脚这颗是唯一点得动的入口。
        所以规则是"谁有客人谁待客"：工具栏带得动就归工具栏，带不动才留页脚。
      */}
      {onToday === undefined ? (
        <View style={styles.footerRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              pickDay(today);
            }}
            style={[
              styles.ghostButton,
              {
                minHeight: tokens['touch-target.min'],
                paddingHorizontal: tokens['space.3'],
                borderRadius: tokens['radius.sm'],
                borderWidth: tokens['border-width.thin'],
                borderColor: tokens['color.border'],
              },
            ]}
            testID={`${testID}-today`}
          >
            {/*
              🔴 按钮标签用 `headline`（base + semibold），与共享 `Button` 的标签同一档
              （`apps/mobile/src/ui/kit.tsx#Button` 里就是 `text.headline`）。
              这一枚是**有边框、`touch-target.min` 高、`accessibilityRole="button"` 的真按钮**，
              它原来写的是 `row-title`（base + **regular**）—— 于是同一句「回到今天」
              在工具栏那版是 `row-meta`、在这一版是 `row-title`，两档都不带字重：
              分享同一枚控件语言的 `Button` 是 semibold，这里却是 regular。见本轮收敛记录。

              ⚠️ 这一枚**只在移动端画**（web 传了 `onToday`，那颗归工具栏），
              所以这次改的只是移动端的按钮标签档位，不动 web 的版面。
            */}
            <Text style={[text['headline'], { color: tokens['color.primary'] }]}>
              {labels.backToToday}
            </Text>
          </Pressable>
        </View>
      ) : null}

    </View>
  );
}

/**
 * 版式。
 *
 * 🔴 **不是 `StyleSheet.create` 常量，而是 `tokens => styles` 的函数**：
 * 唯一的间距（`space.4`）也必须来自设计 token —— `check:design` 会拦下
 * 组件里的裸数字，而它拦得对："这个间距"与"那个间距"各写各的，
 * 正是"同一行在不同容器里长得不一样"的起点。
 */
function makeStyles(tokens: HeytaNativeTokens) {
  return StyleSheet.create({
    /*
     * 🔴 **全高**（R11 批一，产品负责人："它那个日历是全高的，而不是只占一半"）。
     *
     * 原来 root 只有 `gap` ⇒ 高度由内容决定，而内容就是"一行数字 + 三个点"，
     * 于是月历卡片只占屏幕上半截，下面大片空白。
     *
     * 三件套**照抄同仓已实测过的先例** `QuadrantBoard.tsx` 的 `board`：
     * `flexGrow: 1 / flexShrink: 0 / flexBasis: 'auto'`。
     * ⚠️ 刻意**不是** `flex: 1`（= `1 1 0%`）：那等于"被母层裁到那么高"，
     * 而"铺满"要的是**至少长到母层给的空间**。任务多的时候内容比视口高，
     * 允许收缩就会把月历网格压扁 —— 那是另一种"看不见"。
     *
     * ⚠️ 母层必须**把确定高度传下来**，这一层才拿得到空间（只改共享层在两端都空转）：
     *   · RN 是 `Screen` 的 `contentContainerStyle`（`apps/mobile/src/ui/kit.tsx` 已声明 `flexGrow: 1`）；
     *   · web 是 `.ht-content` + 中间那层滚轮宿主 div（`main-area.css` 的
     *     `.ht-content__calendar-host`）—— 这一层 2026-10-03 才补上，缺它的症状
     *     就是"板子有 flexGrow 但还是只占一半"。
     */
    root: {
      flexGrow: 1,
      flexShrink: 0,
      flexBasis: 'auto',
      gap: tokens['space.4'],
    },
    /*
     * 卡片**不**跟着长（批二看图后改的）。
     *
     * 🔴 原来这里写 `flexGrow: 1`，于是"全高"被落实成**月历网格被拉高**：
     *    720 的视口上、今天有 5 条任务时，六行各长到 ~190px，整月要滚着看，
     *    而当天清单被顶到两屏之外（那张图就是这么拍的）。
     *    "全高"要的是**这一屏铺满**，不是**网格撑大**。剩余空间归当天那一格
     *    （`daySection`）—— 那是一个列表，它变高是"能多看几条"，
     *    网格变高只是把数字之间的空拉开。
     *    ⚠️ `flexShrink: 0` 保留：清单变长时不许把网格压扁（那才是"被裁一半"）。
     */
    monthCard: {
      flexShrink: 0,
      gap: 0,
      padding: 0,
      overflow: 'hidden',
    },
    monthCardFill: {
      flexGrow: 1,
      flexShrink: 1,
      minHeight: 0,
    },
    /*
     * 卡片的外壳（内边距 / 圆角 / 边框 / 底色）**只写这一次**。
     *
     * 🔴 原来三处各写一份字面的 token 组合（月历卡、当天卡、日档的工具栏卡）。
     *    三份"看着一样"的边框就是 `check:design` 拦的那件事的起点：某天真要改
     *    卡片描边时，漏掉的那一处不会报错，只会**在那一屏上长得不一样**。
     */
    card: {
      padding: tokens['space.3'],
      borderRadius: tokens['radius.md'],
      borderWidth: tokens['border-width.thin'],
      borderColor: tokens['color.border'],
      backgroundColor: tokens['color.surface'],
    },
    /*
     * flat（Apple 形态）：不描边、不铺白底。
     *
     * 🔴 只写 `borderWidth: 0` **盖不住** `monthCard` 的 `borderBottomWidth` /
     *    `borderEndWidth`：在 RN/RNW 的样式合并里，单独的下/尾边宽度会在
     *    `borderWidth` 之后生效，于是无框模式仍悬着一条最右 + 最底的 **L 形亮边**
     *    （暗色下尤其刺眼）。四边必须**逐条**归零，并把颜色一起做成透明，
     *    才能彻底消掉那条残留外框。
     */
    flatCard: {
      borderWidth: 0,
      borderBottomWidth: 0,
      borderEndWidth: 0,
      borderColor: 'transparent',
      backgroundColor: 'transparent',
    },
    /** 日档的那条工具栏卡：外壳与另两张相同，只需要"不许被压"。 */
    dayToolbarCard: { flexShrink: 0 },
    /* 板内头部已搬进 `CalendarToolbar`（批二）—— 原来这里的
       `monthRow` / `monthTitle` / `iconButton` / `todayButton` 四条跟着搬走，
       留着的下场就是"同一颗按钮两处定义"。 */
    /* 周次列：固定窄宽（不参与 7 列的 flex 平分），列头行留一个同宽空位。 */
    weekNumCell: {
      width: tokens['space.8'],
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekRow: { flexDirection: 'row' },
    /*
     * 六行**只许"不许被压"**，不许"跟着涨"。
     * ⚠️ 刻意**没有** `flexGrow`：卡片现在是内容高度（见 `monthCard`），
     * 给行加 flexGrow 在卡片不涨时空转，而一旦哪天卡片又涨了，
     * 它就把"全高"再次实现成"每行 190px 的横幅"（批二看图拍出来的那个形状）。
     * `flexShrink: 0` 是另一件事：视口一紧也不许把格子压到内容以下 ——
     * 那才是"任务条被裁掉一半"的直接成因（判据在 `e2e/tests/calendar-cells.spec.ts`）。
     */
    /*
     * 🔴 **两档共用同一条**：行只许"不许被压"，不许"跟着涨"。
     *    批三第一版给周档那一行加了 `flexGrow`（理由写的是"那一行就是主体"），
     *    而**判据全绿、图是错的**：空日历时它变成一根 772px 的纯蓝立柱
     *    （选中格是实心主蓝，格子又被拉满整行）—— 见
     *    `docs/plans/ui-review-fill-zh-timeline.md` §9.9 与 §7 #144。
     *    剩余空间归当天那一格这条规则**不分档位**：它变高是"能多看几条"，
     *    网格变高只是把空拉开。
     */
    weekRowBody: { flexShrink: 0 },
    weekRowFill: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      minHeight: 0,
    },
    /* 当天那一格是**唯一吃剩余空间的**：它变高 = 能多看几条；网格变高 = 只是把空拉开。 */
    daySection: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto' },
    /* 空的那天：这一格按内容高度，不占满剩余空间（见调用点的注释）。 */
    daySectionEmpty: { flexGrow: 0 },
    weekCell: { flex: 1, alignItems: 'center' },
    /* 格子里现在**有文字**，所以必须顶对齐 + 左对齐：居中会让三行条
       在格子里上下浮，同一周里"有事的那天"和"没事的那天"文字不同高，
       读起来像表格错位。 */
    cell: {
      flex: 1,
      alignItems: 'stretch',
      justifyContent: 'flex-start',
      paddingHorizontal: tokens['space.1'],
      paddingVertical: tokens['space.1'],
    },
    bar: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
    /* 彩色块 chip 的浅底：铺满条、strong 色、低透明度（不新增 token，RN/RNW 原生支持 opacity）。
       暗色下 0.16 让 chip 与暗底区分度不够、同色字因此显暗，这里微调到 0.22：
       chip 的色块边界更清楚，同色标题随之更易读；状态语义（逾期=danger、
       完成=foreground-subtle、其余=清单色/primary）一个都没变。 */
    barTint: { ...StyleSheet.absoluteFillObject, borderRadius: tokens['radius.sm'], opacity: 0.22 },
    barTitle: { flex: 1, minWidth: 0 },
    dayHeader: { flexDirection: 'row', alignItems: 'center', gap: tokens['space.2'] },
    dayTitle: { flex: 1 },
    footerRow: { flexDirection: 'row', alignItems: 'center' },
    ghostButton: { alignItems: 'center', justifyContent: 'center' },
  });
}
