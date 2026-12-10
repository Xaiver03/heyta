/**
 * 日历页的**界面状态**（Web 壳）
 * ==============================
 *
 * 滴答式外壳把日历拆成两列：左边一列是「迷你月历 + 范围勾选」，右边是月历与
 * 当天清单。两列**必须共享同一个 cursor / selected** —— 否则在侧栏翻到 11 月，
 * 主区还停在 10 月，而两边的圆点各指各的。所以这份状态不能留在 `CalendarView`
 * 的 `useState` 里（它只能被主区看见），也不能提到 `App.tsx`（那会让外壳
 * 长出一份只服务一个视图的状态）。
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 🔴 这里**没有**任何"哪些任务算在范围内"的判断
 *
 * 那条是产品语义，住在 `@heyta/domain` 的 `scopeTasks`（理由见那个函数）。
 * 本文件只存**用户勾了什么**，以及"翻月/选日"这两件事怎么联动。
 *
 * ⚠️ 与 `store.filter`（任务页的筛选）**刻意不共用**：任务页是**单选**判别联合
 * （`TaskFilter`），日历侧栏是**多选**复选框。把两者压成一个形状会得到
 * "既不是单选也不是多选"的第三种，而它的症状是勾第二个把第一个顶掉。
 *
 * ⚠️ 这份状态**不落盘**：它是"这一屏看到哪儿"，不是偏好。刷新回到今天、
 * 全范围与展开侧栏，是滴答同款行为，也是用户重新打开应用时预期的起点。
 */

import { create } from 'zustand';

import {
  FULL_SCOPE,
  startOfWeek,
  toLocalDate,
  type LocalDate,
  type LocalTime,
  type TaskScope,
} from '@heyta/domain';
import {
  loadCalendarDisplayPref,
  loadCalendarLayoutPref,
  saveCalendarDisplayPref,
  saveCalendarLayoutPref,
  type CalendarColorBy,
} from './calendar-display-pref.js';
import {
  calendarCursorFor,
  calendarMonthDrill,
  calendarSelectedForCursor,
  type CalendarViewKind,
} from '@heyta/ui';

type ScopeKind = 'project' | 'tag';

export type CalendarExtendedView = 'none' | 'agenda' | 'multiDay' | 'multiWeek';
export type CalendarColorMode = 'project' | 'quadrant';
export type CalendarDisplayStyle = 'classic' | 'modern';

interface CalendarViewState {
  /** 正在显示的月份（用该月里任意一天表示，与共享板同一个约定）。 */
  cursor: LocalDate;
  /** 选中的那一天。 */
  selected: LocalDate;
  scope: TaskScope;
  /**
   * 主区看的是**一个月**还是**一周**。
   *
   * 🔴 它住在界面状态里而不是共享板里，是因为**这一屏有三个消费者**：
   *   主区的板、页头那个档位下拉、以及滚轮翻月那条手势（`useWheelMonthNav`）。
   *   留在板内部 `useState` 的话，后两个看不见它 —— 那正是 R11 批二
   *   把工具栏搬进页头时踩过的形状（"两份状态"的症状是滚轮翻月而标题不动）。
   */
  view: CalendarViewKind;
  /**
   * Web 端本地的额外一档：`'timetable'`（课程表）或 `null`（不在额外档）。
   *
   * 🔴 它**不进共享 `CalendarViewKind`**（理由见 `calendar-views.ts` 文件头）：课程表是
   *   Web 本次补的档，移动端把同类档扩在本地。`view` 仍记录"最后一次共享档位"，
   *   于是从课程表切回月/周/日/年时，游标与选中不会丢。
   */
  extraView: 'timetable' | null;
  /**
   * 「往选中那天加一条」那行输入框开着没有（R11 批五）。
   *
   * ⚠️ 它和 `view` 一样住在 store 里，因为**开关在页头、输入框在主区** ——
   *   用 `useState` 就得把它提到 `App.tsx`，那等于让外壳长出一份
   *   只服务一个视图的状态（本文件文件头记过这个理由）。
   */
  captureOpen: boolean;
  /** 日档 25 分钟槽位点击触发捕获时的锚点时刻。 */
  captureTime: LocalTime | undefined;
  /** 日历侧栏是否展开。筛选范围独立保留，收起侧栏不会让任务悄悄消失。 */
  calendarSidebarOpen: boolean;
  /**
   * 显示设置：日历格上是否显示**已完成**的任务（对齐滴答「显示设置 → 显示已完成」）。
   *
   * 🔴 这是**阅读偏好**，不是业务判据 —— 它只决定"画不画这一条"，
   *   已完成任务的存储与同步一字不动。默认 `true`（与滴答默认开启一致，
   *   也与补这一项之前的行为一致：本仓此前从不过滤已完成）。
   */
  showCompleted: boolean;
  /**
   * 显示设置：日历上是否显示**倒数纪念日**（对齐滴答「显示设置 → 显示倒数纪念日」）。
   *
   * 关掉只把倒数日这个**第二个数据源**从板子上撤掉，不删除任何事件。
   * 默认 `true`（滴答默认开启，也是 web 接上倒数日之后的既有行为）。
   */
  showCountdown: boolean;
  /** 扩展视图档位（日程 / 多日 / 多周）；`'none'` 时使用基础 `view`。 */
  extendedView: CalendarExtendedView;
  /** 多日视图列数（2..14，默认 5）。 */
  multiDayCount: number;
  /** 多周视图周数（2..6，默认 2）。 */
  multiWeekCount: number;
  /** 日历着色方式：按清单或按四象限。 */
  colorMode: CalendarColorMode;
  /** 日历事件条视觉样式：经典或现代（左侧强调竖条）。 */
  displayStyle: CalendarDisplayStyle;
  /** 显示设置：是否显示检查事项、所有重复周期、习惯、专注记录、课程、辅助时区。 */
  showChecklist: boolean;
  showAllRepeats: boolean;
  showHabits: boolean;
  showFocus: boolean;
  showCourses: boolean;
  secondaryTimezone: boolean;
  /** 分层卡片式「显示设置」弹窗开关。 */
  displaySettingsOpen: boolean;
  /**
   * 显示设置：日历条目的**着色模式**（覆盖图谱 #40「配色」）。
   *
   * - `list`（默认）—— 按任务所属清单的颜色上强调色（`barAccentOf`）；
   * - `priority` —— 按任务优先级的语义色（复用 `@heyta/ui` 的 `priorityColorToken`）；
   * - `off` —— 不着色（`barAccentOf` 恒 `undefined`）。
   *
   * 🔴 与 `showCompleted` / `showCountdown` 一样是**阅读偏好**，不触碰存储与同步。
   */
  colorBy: CalendarColorBy;
  /**
   * 公共事实（调休 / 补班）覆盖表的**变更计数**（W4b）。
   *
   * 🔴 为什么是计数而不是布尔：覆盖表住在 `@heyta/domain` 的模块级状态里，React 看不见它。
   * 每装一次 / 每拉到新版都要让那 42 个格子重算，而 `CalendarView` 把 `dayMarker`
   * 的**函数身份**挂在这个数上 —— 于是无论格子有没有被 memo 包住都会重读 `adjustmentOn()`。
   * 布尔的坏法是"第二次装成同样的值 ⇒ 不触发"，而"部署方改了公告又改回来"正是这种第二次。
   */
  publicFactsEpoch: number;
}

interface CalendarViewActions {
  /**
   * 换月。参数是**该月里的任意一天**，与共享板 `onCursorChange` 给的东西一致。
   *
   * ⚠️ 月/周档**只动 `cursor`，不动 `selected`** —— 翻去看别的月，不等于改选中的那天。
   * 侧栏的两个箭头自己调 `addMonths(cursor, ±1)` 再把结果交进来：
   * 月份算术是领域层的，这里不替它算第二遍。
   * 🔴 **日档是例外**（游标即那一天，两个名字必须同一天），实现里写了原因。
   */
  setCursor: (date: LocalDate) => void;
  /**
   * 选某一天。
   *
   * 🔴 必须**同时把月份跟过去**：点到迷你月历里的补白格（上月 30 号 / 下月 2 号）
   * 是合法意图，只改 `selected` 会让主区列着 10 月的任务、侧栏圈着 9 月的格子。
   * 这条与共享板 `pickDay` 是同一条纪律，两处各写一遍迟早有一边忘。
   */
  selectDay: (date: LocalDate) => void;
  /** 「回到今天」：迷你月历的 ○ 与主区的按钮走同一条路径。 */
  goToToday: (today: LocalDate) => void;
  /**
   * 换档位。**换的那一瞬间要把游标搬到"新档位看得见 selected 的地方"**：
   * 月档游标是"那个月的 1 号"，周档游标是"那一周里的任意一天"。
   * 不搬的症状：选了 10-25 再切到周视图，画面停在月初那一周，
   * 而下面的清单列着 10-25 —— 共享板 `pickDay` 那条纪律的反面。
   */
  setView: (view: CalendarViewKind) => void;
  /**
   * 切到/退出 Web 本地的额外档（课程表）。
   *
   * `setView` 遇到任何共享档会把它清空；这里只负责进入课程表（把游标当成"某一周"）与显式退出。
   */
  setExtraView: (view: 'timetable' | null) => void;
  /**
   * 从年档点进某一个月（R13）。**要改什么由共享层决定**（`calendarMonthDrill`），
   * 这里只负责把它写进状态 —— 包括"选中那天不动"那一条：那个函数返回的对象里
   * 根本没有 `selected`，所以不是"我记得别改"。
   */
  drillIntoMonth: (monthFirstDay: LocalDate) => void;
  /** 开/关那一行输入。开着再点 `+` 就是收起 —— 一屏只有一行输入框。 */
  toggleCapture: () => void;
  /** 在指定日期与时刻槽位打开捕获浮层。 */
  openCaptureAtSlot: (date: LocalDate, time: LocalTime) => void;
  toggleCalendarSidebar: () => void;
  setCalendarSidebarOpen: (open: boolean) => void;
  /** 「显示设置」两个开关（阅读偏好，见 `showCompleted` / `showCountdown`）。 */
  setShowCompleted: (value: boolean) => void;
  setShowCountdown: (value: boolean) => void;
  /** 显示设置：着色模式（见 `colorBy`）。 */
  setColorBy: (value: CalendarColorBy) => void;
  setExtendedView: (value: CalendarExtendedView) => void;
  setMultiDayCount: (count: number) => void;
  setMultiWeekCount: (count: number) => void;
  setColorMode: (value: CalendarColorMode) => void;
  setDisplayStyle: (value: CalendarDisplayStyle) => void;
  setShowChecklist: (value: boolean) => void;
  setShowAllRepeats: (value: boolean) => void;
  setShowHabits: (value: boolean) => void;
  setShowFocus: (value: boolean) => void;
  setShowCourses: (value: boolean) => void;
  setSecondaryTimezone: (value: boolean) => void;
  setDisplaySettingsOpen: (open: boolean) => void;
  /** 勾/去掉一条清单或一个标签。 */
  toggleScopeItem: (kind: ScopeKind, id: string) => void;
  /**
   * 分组头的**总勾**：整组已全选 ⇒ 清空这一组，否则整组全选。
   * `ids` 由宿主给（"这一组现在有哪些"是数据问题，不是这里的判断）。
   */
  setScopeGroup: (kind: ScopeKind, ids: readonly string[]) => void;
  /** 「所有」那一行：清掉全部勾选 = 显示全部。 */
  resetScope: () => void;
  /** 公共事实覆盖表变了 —— 让日历重算（见 `publicFactsEpoch`）。 */
  bumpPublicFactsEpoch: () => void;
}

function idsOf(scope: TaskScope, kind: ScopeKind): readonly string[] {
  return kind === 'project' ? scope.projectIds : scope.tagIds;
}

/**
 * 🔴 游标规则（"要让某天可见，游标放哪"）与日档那条"游标带走选中"**不在本文件**：
 *   它们在 `@heyta/ui` 的 `calendar/model.ts`（`calendarCursorFor` /
 *   `calendarSelectedForCursor`）。这里原来有一份本地 `cursorFor`，
 *   移动端补上档位入口时就要抄第二份 —— 已删，两端共用那一份（AGENTS §3.5）。
 */
function withIds(scope: TaskScope, kind: ScopeKind, ids: readonly string[]): TaskScope {
  return kind === 'project' ? { ...scope, projectIds: ids } : { ...scope, tagIds: ids };
}

/** 把三项显示偏好写回本机存储。切换即持久，「界面变了但没存」不可能发生。 */
function persistDisplay(state: CalendarViewState): void {
  saveCalendarDisplayPref({
    showCompleted: state.showCompleted,
    showCountdown: state.showCountdown,
    colorBy: state.colorBy,
  });
}

/**
 * 显示设置的初始值：**模块初始化时读一次**本机偏好（`localStorage`）。
 *
 * 🔴 只在建 store 时读一次，不在每次渲染读 —— 否则"用户在设置里切换"与
 * "每次渲染重新读盘"会互相覆盖（切换后立刻被旧值盖回）。
 */
function persistLayout(state: CalendarViewState): void {
  saveCalendarLayoutPref({
    view: state.view,
    calendarSidebarOpen: state.calendarSidebarOpen,
  });
}

const displayPref = loadCalendarDisplayPref();
const layoutPref = loadCalendarLayoutPref();

/** 扩展档（多日/多周/日程）的光标归一；课程表由调用处按周单独处理。 */
function cursorForState(
  view: CalendarViewKind,
  extendedView: CalendarExtendedView,
  date: LocalDate,
): LocalDate {
  if (extendedView === 'multiDay' || extendedView === 'agenda') return date;
  if (extendedView === 'multiWeek') return startOfWeek(date);
  return calendarCursorFor(view, date);
}

export const useCalendarViewStore = create<CalendarViewState & CalendarViewActions>((set, get) => ({
  // ⚠️ 这里读一次时钟是**给界面播种**，不是业务判断 —— 领域层的
  // "now 显式传入、不在函数里读时钟"那条纪律针对的是判据，不是首屏渲染。
  cursor: calendarCursorFor(layoutPref.view, toLocalDate(Date.now())),
  selected: toLocalDate(Date.now()),
  scope: FULL_SCOPE,
  view: layoutPref.view,
  extraView: null,
  captureOpen: false,
  captureTime: undefined,
  calendarSidebarOpen: layoutPref.calendarSidebarOpen,
  // 显示设置三项：**从本机偏好读初始值**（刷新后仍在），读取失败退默认（见 readonly 文件头）。
  showCompleted: displayPref.showCompleted,
  showCountdown: displayPref.showCountdown,
  colorBy: displayPref.colorBy,
  extendedView: 'none',
  multiDayCount: 5,
  multiWeekCount: 2,
  colorMode: 'project',
  displayStyle: 'classic',
  showChecklist: false,
  showAllRepeats: true,
  showHabits: true,
  showFocus: true,
  showCourses: true,
  secondaryTimezone: false,
  displaySettingsOpen: false,
  publicFactsEpoch: 0,

  setCursor: (date) => {
    // 🔴 游标怎么归一、选中跟不跟着走，两条规则都在 `@heyta/ui`（本文件不再抄一份）。
    //   日档里"游标必须带走选中"的理由与它的判据写在那里（`calendarSelectedForCursor`），
    //   症状是**安静地各指一天**：轴翻到 10-05、侧栏还圈着 10-03、新任务写进了 10-03。
    //   判据：`apps/web/tests/calendar-day-view.spec.tsx`（含变异臂 Z）。
    //   课程表档把游标当成"一周里的任意一天"（与周档一致）；扩展档按 cursorForState。
    set((state) => {
      if (state.extraView === 'timetable') {
        return {
          cursor: calendarCursorFor('week', date),
          selected: calendarSelectedForCursor('week', date, state.selected),
        };
      }
      return {
        cursor: cursorForState(state.view, state.extendedView, date),
        selected:
          state.extendedView === 'none'
            ? calendarSelectedForCursor(state.view, date, state.selected)
            : state.selected,
      };
    });
  },

  selectDay: (date) => {
    set((state) => ({
      selected: date,
      cursor:
        state.extraView === 'timetable'
          ? calendarCursorFor('week', date)
          : cursorForState(state.view, state.extendedView, date),
      captureTime: undefined,
    }));
  },

  goToToday: (today) => {
    set((state) => ({
      selected: today,
      cursor:
        state.extraView === 'timetable'
          ? calendarCursorFor('week', today)
          : cursorForState(state.view, state.extendedView, today),
    }));
  },

  setView: (view) => {
    // 切到任何共享档都退出课程表 / 扩展档 —— 分段控件里选中态只能有一个。
    set((state) => ({ view, extraView: null, extendedView: 'none', cursor: calendarCursorFor(view, state.selected) }));
    persistLayout(get());
  },

  setExtraView: (extraView) => {
    set((state) =>
      extraView === 'timetable'
        ? // 进入课程表：把游标当成"包含选中那天的那一周"（周档的约定：任意一天）。
          { extraView, cursor: calendarCursorFor('week', state.selected) }
        : { extraView: null },
    );
  },

  setExtendedView: (extendedView) => {
    set((state) => ({
      extendedView,
      cursor: cursorForState(state.view, extendedView, state.selected),
    }));
  },

  setMultiDayCount: (count) => {
    const clamped = Math.max(2, Math.min(14, Math.round(count)));
    set((state) => ({
      multiDayCount: clamped,
      extendedView: 'multiDay',
      cursor: cursorForState(state.view, 'multiDay', state.selected),
    }));
  },

  setMultiWeekCount: (count) => {
    const clamped = Math.max(2, Math.min(6, Math.round(count)));
    set((state) => ({
      multiWeekCount: clamped,
      extendedView: 'multiWeek',
      cursor: cursorForState(state.view, 'multiWeek', state.selected),
    }));
  },

  setColorMode: (colorMode) => {
    set({ colorMode });
  },

  setDisplayStyle: (displayStyle) => {
    set({ displayStyle });
  },

  setShowChecklist: (showChecklist) => {
    set({ showChecklist });
  },

  setShowAllRepeats: (showAllRepeats) => {
    set({ showAllRepeats });
  },

  setShowHabits: (showHabits) => {
    set({ showHabits });
  },

  setShowFocus: (showFocus) => {
    set({ showFocus });
  },

  setShowCourses: (showCourses) => {
    set({ showCourses });
  },

  setSecondaryTimezone: (secondaryTimezone) => {
    set({ secondaryTimezone });
  },

  setDisplaySettingsOpen: (displaySettingsOpen) => {
    set({ displaySettingsOpen });
  },

  drillIntoMonth: (monthFirstDay) => {
    set(() => ({ ...calendarMonthDrill(monthFirstDay), extraView: null }));
  },

  toggleCapture: () => {
    set((state) => ({ captureOpen: !state.captureOpen, captureTime: undefined }));
  },

  openCaptureAtSlot: (date, time) => {
    set((state) => ({
      selected: date,
      cursor: calendarCursorFor(state.view, date),
      captureTime: time,
      captureOpen: true,
    }));
  },

  toggleCalendarSidebar: () => {
    set((state) => ({ calendarSidebarOpen: !state.calendarSidebarOpen }));
    persistLayout(get());
  },

  setCalendarSidebarOpen: (open) => {
    set({ calendarSidebarOpen: open });
    persistLayout(get());
  },

  setShowCompleted: (value) => {
    set({ showCompleted: value });
    persistDisplay(get());
  },

  setShowCountdown: (value) => {
    set({ showCountdown: value });
    persistDisplay(get());
  },

  setColorBy: (value) => {
    set({ colorBy: value });
    persistDisplay(get());
  },

  toggleScopeItem: (kind, id) => {
    set((state) => {
      const current = idsOf(state.scope, kind);
      const next = current.includes(id)
        ? current.filter((existing) => existing !== id)
        : [...current, id];
      return { scope: withIds(state.scope, kind, next) };
    });
  },

  setScopeGroup: (kind, ids) => {
    set((state) => {
      const current = idsOf(state.scope, kind);
      const allSelected = ids.length > 0 && ids.every((id) => current.includes(id));
      return { scope: withIds(state.scope, kind, allSelected ? [] : [...ids]) };
    });
  },

  resetScope: () => {
    set({ scope: FULL_SCOPE });
  },

  bumpPublicFactsEpoch: () => {
    set((state) => ({ publicFactsEpoch: state.publicFactsEpoch + 1 }));
  },
}));
