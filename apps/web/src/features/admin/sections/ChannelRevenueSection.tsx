import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface ChannelRow {
  readonly id: number;
  readonly channel: string;
  readonly orders: number;
  readonly revenue: string;
}

/**
 * 渠道营收报表（商业化）。当前为前端骨架：按渠道的收入聚合列表，数据留后端 admin 接口位。
 */
export function ChannelRevenueSection() {
  const { t } = useI18n();
  const [rows] = useState<ChannelRow[]>([]);

  const columns: readonly DataTableColumn<ChannelRow>[] = [
    { key: 'channel', header: t('web.admin.channel.col.channel'), render: (r) => r.channel },
    { key: 'orders', header: t('web.admin.channel.col.orders'), render: (r) => String(r.orders) },
    { key: 'revenue', header: t('web.admin.channel.col.revenue'), render: (r) => r.revenue },
  ];

  return (
    <div data-testid="admin-channel">
      <DataTable<ChannelRow>
        title={t('web.admin.channel.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
