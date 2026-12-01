import type { AdminAutoDiscountItem } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 优惠自动折扣。真实数据来自 GET /api/admin/auto-discounts。
 */
export function AutoDiscountSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminAutoDiscountItem[] = store.autoDiscounts?.items ?? [];

  const columns: readonly DataTableColumn<AdminAutoDiscountItem>[] = [
    { key: 'name', header: t('web.admin.autodiscount.col.name'), render: (r) => r.name },
    { key: 'condition', header: t('web.admin.autodiscount.col.condition'), render: (r) => r.condition },
    { key: 'off', header: t('web.admin.autodiscount.col.off'), render: (r) => r.off },
    {
      key: 'active',
      header: t('web.admin.autodiscount.col.status'),
      render: (r) => (
        <Badge tone={r.active ? 'success' : 'neutral'}>
          {t(r.active ? 'web.admin.autodiscount.status.on' : 'web.admin.autodiscount.status.off')}
        </Badge>
      ),
    },
  ];

  return (
    <div data-testid="admin-autodiscount">
      <DataTable<AdminAutoDiscountItem>
        title={t('web.admin.autodiscount.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
