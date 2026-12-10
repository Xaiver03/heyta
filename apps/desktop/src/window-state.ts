import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface WindowBounds {
  readonly x?: number;
  readonly y?: number;
  readonly width: number;
  readonly height: number;
  readonly isMaximized?: boolean;
}

export interface DisplayWorkArea {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface WindowBoundsPolicy {
  readonly defaultWidth: number;
  readonly defaultHeight: number;
  readonly minWidth: number;
  readonly minHeight: number;
}

/** 主窗口固定推荐尺寸与安全最小尺寸（保证自适应不崩、不遮挡笔记本屏）。 */
export const MAIN_WINDOW_POLICY: WindowBoundsPolicy = {
  defaultWidth: 1200,
  defaultHeight: 780,
  minWidth: 820,
  minHeight: 580,
};

/** 独立设置窗口固定推荐尺寸与安全最小尺寸。 */
export const SETTINGS_WINDOW_POLICY: WindowBoundsPolicy = {
  defaultWidth: 960,
  defaultHeight: 680,
  minWidth: 760,
  minHeight: 560,
};

interface PersistedWindowStates {
  main?: WindowBounds;
  settings?: WindowBounds;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * 校验并夹取窗口几何：
 * 1. 宽高永远不小于最小安全尺寸；
 * 2. 若有显示器工作区，则宽高不超过目标屏工作区，坐标保证窗口主体落在可见屏内
 *    （拔掉外接显示器后不会在屏外打开）。
 */
export function resolveWindowBounds(
  saved: WindowBounds | undefined,
  policy: WindowBoundsPolicy,
  workAreas: readonly DisplayWorkArea[],
): WindowBounds {
  const rawWidth = saved && isFiniteNumber(saved.width) ? saved.width : policy.defaultWidth;
  const rawHeight = saved && isFiniteNumber(saved.height) ? saved.height : policy.defaultHeight;
  const isMaximized = saved?.isMaximized === true;

  if (workAreas.length === 0) {
    return {
      ...(saved && isFiniteNumber(saved.x) ? { x: Math.round(saved.x) } : {}),
      ...(saved && isFiniteNumber(saved.y) ? { y: Math.round(saved.y) } : {}),
      width: Math.max(policy.minWidth, Math.round(rawWidth)),
      height: Math.max(policy.minHeight, Math.round(rawHeight)),
      isMaximized,
    };
  }

  const hasSavedPos = saved !== undefined && isFiniteNumber(saved.x) && isFiniteNumber(saved.y);
  const centerX = hasSavedPos ? saved.x! + rawWidth / 2 : undefined;
  const centerY = hasSavedPos ? saved.y! + rawHeight / 2 : undefined;

  const targetDisplay =
    (centerX !== undefined && centerY !== undefined
      ? workAreas.find(
          (area) =>
            centerX >= area.x &&
            centerX <= area.x + area.width &&
            centerY >= area.y &&
            centerY <= area.y + area.height,
        )
      : undefined) ?? workAreas[0]!;

  const width = clamp(rawWidth, Math.min(policy.minWidth, targetDisplay.width), targetDisplay.width);
  const height = clamp(rawHeight, Math.min(policy.minHeight, targetDisplay.height), targetDisplay.height);

  if (!hasSavedPos) {
    const x = Math.round(targetDisplay.x + (targetDisplay.width - width) / 2);
    const y = Math.round(targetDisplay.y + (targetDisplay.height - height) / 2);
    return { x, y, width, height, isMaximized };
  }

  const x = clamp(saved.x!, targetDisplay.x, targetDisplay.x + targetDisplay.width - width);
  const y = clamp(saved.y!, targetDisplay.y, targetDisplay.y + targetDisplay.height - height);
  return { x, y, width, height, isMaximized };
}

export function loadSavedWindowBounds(
  filePath: string,
  key: keyof PersistedWindowStates,
): WindowBounds | undefined {
  try {
    if (!existsSync(filePath)) return undefined;
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as PersistedWindowStates;
    const entry = parsed?.[key];
    if (!entry || typeof entry !== 'object') return undefined;
    if (!isFiniteNumber(entry.width) || !isFiniteNumber(entry.height)) return undefined;
    return {
      ...(isFiniteNumber(entry.x) ? { x: entry.x } : {}),
      ...(isFiniteNumber(entry.y) ? { y: entry.y } : {}),
      width: entry.width,
      height: entry.height,
      isMaximized: entry.isMaximized === true,
    };
  } catch {
    return undefined;
  }
}

export function saveWindowBounds(
  filePath: string,
  key: keyof PersistedWindowStates,
  bounds: WindowBounds,
): void {
  try {
    let existing: PersistedWindowStates = {};
    if (existsSync(filePath)) {
      try {
        existing = JSON.parse(readFileSync(filePath, 'utf8')) as PersistedWindowStates;
      } catch {
        existing = {};
      }
    }
    const next: PersistedWindowStates = {
      ...existing,
      [key]: {
        ...(isFiniteNumber(bounds.x) ? { x: Math.round(bounds.x) } : {}),
        ...(isFiniteNumber(bounds.y) ? { y: Math.round(bounds.y) } : {}),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height),
        isMaximized: bounds.isMaximized === true,
      },
    };
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // 窗口几何落盘失败不阻塞应用运行。
  }
}
