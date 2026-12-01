import type { AdminBlocklistItem } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 黑名单（用户：当前锁定 / 多次失败登录）。真实数据来自 GET /api/admin/blocklist。
 */
export function BlocklistSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminBlocklistItem[] = store.blocklist?.items ?? [];

  const columns: readonly DataTableColumn<AdminBlocklistItem>[] = [
    { key: 'user', header: t('web.admin.blocklist.col.user'), render: (r) => r.user },
    { key: 'reason', header: t('web.admin.blocklist.col.reason'), render: (r) => r.reason },
    { key: 'at', header: t('web.admin.blocklist.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-blocklist">
      <DataTable<AdminBlocklistItem>
        title={t('web.admin.blocklist.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
