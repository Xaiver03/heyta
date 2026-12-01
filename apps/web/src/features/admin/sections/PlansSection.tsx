import type { AdminGrantSku } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 套餐与方案。真实数据来自 GET /api/admin/skus（SKU_GRANTS 档位投影）。
 */
export function PlansSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminGrantSku[] = store.plansSkus?.skus ?? [];

  const columns: readonly DataTableColumn<AdminGrantSku>[] = [
    { key: 'sku', header: t('web.admin.plans.col.sku'), render: (r) => r.priceId },
    { key: 'grants', header: t('web.admin.plans.col.grants'), render: (r) => (r.grants.length > 0 ? r.grants.join(', ') : '—') },
    {
      key: 'sellable',
      header: t('web.admin.plans.col.sellable'),
      render: (r) => (
        <Badge tone={r.sellable ? 'success' : 'neutral'}>
          {t(r.sellable ? 'web.admin.plans.status.sellable' : 'web.admin.plans.status.unsellable')}
        </Badge>
      ),
    },
  ];

  return (
    <div data-testid="admin-plans">
      <DataTable<AdminGrantSku>
        title={t('web.admin.plans.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => row.priceId}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
