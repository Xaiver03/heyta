import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import { MetricGrid, StatCard } from '../../../components/hta/index.js';

interface RetentionRow {
  readonly id: number;
  readonly cohort: string;
  readonly d1: string;
  readonly d7: string;
  readonly d30: string;
}

/**
 * 数据分析看板。当前为前端骨架：关键指标卡 + 留存队列，数据留后端 admin 接口位。
 */
export function AnalyticsSection() {
  const { t } = useI18n();
  const [cohorts] = useState<RetentionRow[]>([]);
  const dash = '—';
  const funnel = [
    { label: t('web.admin.analytics.funnel.register'), pct: '100%' },
    { label: t('web.admin.analytics.funnel.activate'), pct: '72%' },
    { label: t('web.admin.analytics.funnel.paid'), pct: '38%' },
    { label: t('web.admin.analytics.funnel.renew'), pct: '21%' },
  ];

  const columns: readonly DataTableColumn<RetentionRow>[] = [
    { key: 'cohort', header: t('web.admin.analytics.col.cohort'), render: (r) => r.cohort },
    { key: 'd1', header: t('web.admin.analytics.col.d1'), render: (r) => r.d1 },
    { key: 'd7', header: t('web.admin.analytics.col.d7'), render: (r) => r.d7 },
    { key: 'd30', header: t('web.admin.analytics.col.d30'), render: (r) => r.d30 },
  ];

  return (
    <div data-testid="admin-analytics">
      <MetricGrid>
        <StatCard label={t('web.admin.analytics.dau')} value={dash} />
        <StatCard label={t('web.admin.analytics.wau')} value={dash} />
        <StatCard label={t('web.admin.analytics.mau')} value={dash} />
        <StatCard label={t('web.admin.analytics.newUsers')} value={dash} />
      </MetricGrid>
      <div className="hta-funnel">
        {funnel.map((stage) => (
          <div key={stage.label} className="hta-funnel__row">
            <span className="hta-funnel__label">{stage.label}</span>
            <span className="hta-funnel__track">
              <span className="hta-funnel__bar" style={{ inlineSize: stage.pct }} />
            </span>
            <span className="hta-funnel__val">{stage.pct}</span>
          </div>
        ))}
      </div>
      <DataTable<RetentionRow>
        title={t('web.admin.analytics.retention')}
        rows={cohorts}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
