import type { AdminAuditLogItem } from '@heyta/app-host';
import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

/**
 * 审计日志（数据活动记录）。真实数据来自 GET /api/admin/audit-logs（operation 元数据投影）。
 */
export function AuditLogSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminAuditLogItem[] = store.auditLogs?.items ?? [];

  const columns: readonly DataTableColumn<AdminAuditLogItem>[] = [
    { key: 'at', header: t('web.admin.audit.col.at'), render: (r) => r.at },
    { key: 'actor', header: t('web.admin.audit.col.actor'), render: (r) => r.actor },
    { key: 'action', header: t('web.admin.audit.col.action'), render: (r) => r.action },
    { key: 'target', header: t('web.admin.audit.col.target'), render: (r) => r.target },
  ];

  return (
    <div data-testid="admin-audit">
      <DataTable<AdminAuditLogItem>
        title={t('web.admin.audit.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
