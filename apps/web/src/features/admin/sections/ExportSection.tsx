import type { AdminExportItem } from '@heyta/app-host';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

const TONE: Record<string, 'success' | 'neutral'> = { done: 'success', pending: 'neutral', failed: 'neutral' };

/**
 * 导出中心。真实数据来自 GET /api/admin/export-tasks。
 */
export function ExportSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminExportItem[] = store.exportTasks?.items ?? [];

  const columns: readonly DataTableColumn<AdminExportItem>[] = [
    { key: 'kind', header: t('web.admin.export.col.kind'), render: (r) => r.kind },
    { key: 'scope', header: t('web.admin.export.col.scope'), render: (r) => r.scope },
    {
      key: 'status',
      header: t('web.admin.export.col.status'),
      render: (r) => (
        <Badge tone={TONE[r.status] ?? 'neutral'}>{t(`web.admin.export.status.${r.status}` as MessageKey)}</Badge>
      ),
    },
    { key: 'at', header: t('web.admin.export.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-export">
      <DataTable<AdminExportItem>
        title={t('web.admin.export.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
