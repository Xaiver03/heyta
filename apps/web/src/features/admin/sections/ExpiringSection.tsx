import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface ExpiringRow {
  readonly id: number;
  readonly user: string;
  readonly plan: string;
  readonly expiresAt: string;
  readonly daysLeft: number;
}

/**
 * 订阅到期预警（商业化）。当前为前端骨架：即将到期的订阅列表，数据留后端 admin 接口位。
 */
export function ExpiringSection() {
  const { t } = useI18n();
  const [rows] = useState<ExpiringRow[]>([]);

  const columns: readonly DataTableColumn<ExpiringRow>[] = [
    { key: 'user', header: t('web.admin.expiring.col.user'), render: (r) => r.user },
    { key: 'plan', header: t('web.admin.expiring.col.plan'), render: (r) => r.plan },
    { key: 'expiresAt', header: t('web.admin.expiring.col.expiresAt'), render: (r) => r.expiresAt },
    { key: 'daysLeft', header: t('web.admin.expiring.col.daysLeft'), render: (r) => String(r.daysLeft) },
  ];

  return (
    <div data-testid="admin-expiring">
      <DataTable<ExpiringRow>
        title={t('web.admin.expiring.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
