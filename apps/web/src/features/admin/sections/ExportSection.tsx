import { useState } from 'react';

import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

type ExportStatus = 'pending' | 'done' | 'failed';

interface ExportRow {
  readonly id: number;
  readonly kind: string;
  readonly scope: string;
  readonly status: ExportStatus;
  readonly at: string;
}

/**
 * 导出中心（系统·运营维护）。当前为前端骨架：导出任务列表，数据留后端 admin 接口位。
 */
export function ExportSection() {
  const { t } = useI18n();
  const [rows] = useState<ExportRow[]>([]);

  const statusTone: Record<ExportStatus, 'success' | 'neutral'> = {
    pending: 'neutral',
    done: 'success',
    failed: 'neutral',
  };

  const columns: readonly DataTableColumn<ExportRow>[] = [
    { key: 'kind', header: t('web.admin.export.col.kind'), render: (r) => r.kind },
    { key: 'scope', header: t('web.admin.export.col.scope'), render: (r) => r.scope },
    {
      key: 'status',
      header: t('web.admin.export.col.status'),
      render: (r) => (
        <Badge tone={statusTone[r.status]}>{t(`web.admin.export.status.${r.status}` as MessageKey)}</Badge>
      ),
    },
    { key: 'at', header: t('web.admin.export.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-export">
      <DataTable<ExportRow>
        title={t('web.admin.export.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
