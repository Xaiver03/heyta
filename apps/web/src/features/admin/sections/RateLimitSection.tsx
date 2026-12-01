import type { AdminRateLimitItem } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 限流记录。真实数据来自 GET /api/admin/rate-limit-hits。
 */
export function RateLimitSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminRateLimitItem[] = store.rateLimitHits?.items ?? [];

  const columns: readonly DataTableColumn<AdminRateLimitItem>[] = [
    { key: 'endpoint', header: t('web.admin.ratelimit.col.endpoint'), render: (r) => r.endpoint },
    { key: 'limit', header: t('web.admin.ratelimit.col.limit'), render: (r) => r.limit },
    { key: 'hits', header: t('web.admin.ratelimit.col.hits'), render: (r) => String(r.hits) },
    { key: 'at', header: t('web.admin.ratelimit.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-ratelimit">
      <DataTable<AdminRateLimitItem>
        title={t('web.admin.ratelimit.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
