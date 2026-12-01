import type { AdminExpiringItem } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 到期预警（30 天内到期订阅）。真实数据来自 GET /api/admin/subscriptions/expiring。
 */
export function ExpiringSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminExpiringItem[] = store.expiring?.items ?? [];

  const columns: readonly DataTableColumn<AdminExpiringItem>[] = [
    { key: 'user', header: t('web.admin.expiring.col.user'), render: (r) => r.user },
    { key: 'plan', header: t('web.admin.expiring.col.plan'), render: (r) => r.plan },
    { key: 'expiresAt', header: t('web.admin.expiring.col.expiresAt'), render: (r) => r.expiresAt },
    { key: 'daysLeft', header: t('web.admin.expiring.col.daysLeft'), render: (r) => String(r.daysLeft) },
  ];

  return (
    <div data-testid="admin-expiring">
      <DataTable<AdminExpiringItem>
        title={t('web.admin.expiring.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
