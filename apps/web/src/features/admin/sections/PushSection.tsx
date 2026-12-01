import type { AdminPushItem } from '@heyta/app-host';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 触达与推送。真实数据来自 GET /api/admin/push-tasks。
 */
export function PushSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminPushItem[] = store.pushTasks?.items ?? [];

  const columns: readonly DataTableColumn<AdminPushItem>[] = [
    { key: 'title', header: t('web.admin.push.col.title'), render: (r) => r.title },
    { key: 'target', header: t('web.admin.push.col.target'), render: (r) => r.target },
    {
      key: 'status',
      header: t('web.admin.push.col.status'),
      render: (r) => (
        <Badge tone={r.status === 'sent' ? 'success' : 'neutral'}>
          {t(`web.admin.push.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
  ];

  return (
    <div data-testid="admin-push">
      <DataTable<AdminPushItem>
        title={t('web.admin.push.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
