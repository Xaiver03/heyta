import type { ReactNode } from 'react';

import './hta.css';

export type StatTone = 'default' | 'warning' | 'success' | 'danger';

export interface StatCardProps {
  readonly label: ReactNode;
  readonly value: ReactNode;
  /** 可选右上图标（对齐创业OS StatCard 头部行）。 */
  readonly icon?: ReactNode;
  /** 可选次行数据事实（如已验证数、总记录数等）。 */
  readonly trend?: ReactNode;
  readonly tone?: StatTone;
  readonly testID?: string;
}

/** 单个指标卡：上行标题 + 图标，下行等宽大数字 + 可选次行事实。 */
export function StatCard({
  label,
  value,
  icon,
  trend,
  tone = 'default',
  testID,
}: StatCardProps): React.JSX.Element {
  return (
    <div className={`hta-stat-card hta-stat-card--${tone}`} data-testid={testID}>
      <div className="hta-stat-card__head">
        <span className="hta-stat-card__label ht-type-body-sm">{label}</span>
        {icon === undefined ? null : (
          <span className="hta-stat-card__icon" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <span className="hta-stat-card__value ht-type-numeric-summary">{value}</span>
      {trend === undefined ? null : <span className="hta-stat-card__trend ht-type-row-meta">{trend}</span>}
    </div>
  );
}

export interface MetricGridProps {
  readonly children: ReactNode;
  readonly testID?: string;
}

/** 多张统计卡的栅格：默认 4 列自适应，窄屏折 2 列。 */
export function MetricGrid({ children, testID }: MetricGridProps): React.JSX.Element {
  return (
    <div className="hta-metric-grid" data-testid={testID}>
      {children}
    </div>
  );
}
