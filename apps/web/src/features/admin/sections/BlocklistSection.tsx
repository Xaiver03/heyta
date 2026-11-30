import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface BlockRow {
  readonly id: number;
  readonly user: string;
  readonly reason: string;
  readonly at: string;
}

/**
 * 黑名单 / 风控。当前为前端骨架：只读名单列表，数据留后端 admin 接口位。
 */
export function BlocklistSection() {
  const { t } = useI18n();
  const [rows] = useState<BlockRow[]>([]);

  const columns: readonly DataTableColumn<BlockRow>[] = [
    { key: 'user', header: t('web.admin.blocklist.col.user'), render: (r) => r.user },
    { key: 'reason', header: t('web.admin.blocklist.col.reason'), render: (r) => r.reason },
    { key: 'at', header: t('web.admin.blocklist.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-blocklist">
      <DataTable<BlockRow>
        title={t('web.admin.blocklist.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
