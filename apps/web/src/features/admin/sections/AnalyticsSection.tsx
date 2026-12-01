import type { AdminRetentionItem } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import { MetricGrid, StatCard } from '../../../components/hta/index.js';
import type { AdminStoreState } from '../store.js';

const fmt = (v: number | null): string => (v === null ? '—' : `${v}%`);

/**
 * 数据分析看板。留存队列来自 GET /api/admin/retention；DAU/漏斗尚待埋点数据源。
 */
export function AnalyticsSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminRetentionItem[] = store.retention?.items ?? [];
  const dash = '—';

  const columns: readonly DataTableColumn<AdminRetentionItem>[] = [
    { key: 'cohort', header: t('web.admin.analytics.col.cohort'), render: (r) => r.cohort },
    { key: 'd1', header: t('web.admin.analytics.col.d1'), render: (r) => fmt(r.d1) },
    { key: 'd7', header: t('web.admin.analytics.col.d7'), render: (r) => fmt(r.d7) },
    { key: 'd30', header: t('web.admin.analytics.col.d30'), render: (r) => fmt(r.d30) },
  ];

  return (
    <div data-testid="admin-analytics">
      <MetricGrid>
        <StatCard label={t('web.admin.analytics.dau')} value={dash} />
        <StatCard label={t('web.admin.analytics.wau')} value={dash} />
        <StatCard label={t('web.admin.analytics.mau')} value={dash} />
        <StatCard label={t('web.admin.analytics.newUsers')} value={dash} />
      </MetricGrid>
      <DataTable<AdminRetentionItem>
        title={t('web.admin.analytics.retention')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
