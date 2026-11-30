import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface RateRow {
  readonly id: number;
  readonly endpoint: string;
  readonly limit: string;
  readonly hits: number;
  readonly at: string;
}

/**
 * 限流记录（系统）。当前为前端骨架：限流命中列表，数据留后端 admin 接口位。
 */
export function RateLimitSection() {
  const { t } = useI18n();
  const [rows] = useState<RateRow[]>([]);

  const columns: readonly DataTableColumn<RateRow>[] = [
    { key: 'endpoint', header: t('web.admin.ratelimit.col.endpoint'), render: (r) => r.endpoint },
    { key: 'limit', header: t('web.admin.ratelimit.col.limit'), render: (r) => r.limit },
    { key: 'hits', header: t('web.admin.ratelimit.col.hits'), render: (r) => String(r.hits) },
    { key: 'at', header: t('web.admin.ratelimit.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-ratelimit">
      <DataTable<RateRow>
        title={t('web.admin.ratelimit.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
