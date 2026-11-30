import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface AuditRow {
  readonly id: number;
  readonly at: string;
  readonly actor: string;
  readonly action: string;
  readonly target: string;
}

/**
 * 操作/审计日志。当前为前端骨架：只读日志列表，数据留后端 admin 接口位。
 */
export function AuditLogSection() {
  const { t } = useI18n();
  const [rows] = useState<AuditRow[]>([]);

  const columns: readonly DataTableColumn<AuditRow>[] = [
    { key: 'at', header: t('web.admin.audit.col.at'), render: (r) => r.at },
    { key: 'actor', header: t('web.admin.audit.col.actor'), render: (r) => r.actor },
    { key: 'action', header: t('web.admin.audit.col.action'), render: (r) => r.action },
    { key: 'target', header: t('web.admin.audit.col.target'), render: (r) => r.target },
  ];

  return (
    <div data-testid="admin-audit">
      <DataTable<AuditRow>
        title={t('web.admin.audit.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
