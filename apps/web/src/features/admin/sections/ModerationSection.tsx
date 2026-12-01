import { useState } from 'react';

import type { AdminModerationItem } from '@heyta/app-host';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import { Tabs } from '../../../components/hta/Tabs.js';
import type { AdminStoreState } from '../store.js';

const STATUS_TONE: Record<string, 'success' | 'neutral'> = {
  approved: 'success',
  pending: 'neutral',
  rejected: 'neutral',
};

/**
 * 内容审核。真实数据来自 GET /api/admin/moderation。
 */
export function ModerationSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<string>('all');
  const rows: readonly AdminModerationItem[] = store.moderation?.items ?? [];
  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  const columns: readonly DataTableColumn<AdminModerationItem>[] = [
    { key: 'item', header: t('web.admin.moderation.col.item'), render: (r) => r.item },
    { key: 'author', header: t('web.admin.moderation.col.author'), render: (r) => r.author },
    { key: 'kind', header: t('web.admin.moderation.col.kind'), render: (r) => r.kind },
    {
      key: 'status',
      header: t('web.admin.moderation.col.status'),
      render: (r) => (
        <Badge tone={STATUS_TONE[r.status] ?? 'neutral'}>
          {t(`web.admin.moderation.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
    { key: 'at', header: t('web.admin.moderation.col.at'), render: (r) => r.at },
  ];

  const statusTabs = [
    { key: 'all', label: t('web.admin.moderation.filter.all') },
    { key: 'pending', label: t('web.admin.moderation.status.pending') },
    { key: 'approved', label: t('web.admin.moderation.status.approved') },
    { key: 'rejected', label: t('web.admin.moderation.status.rejected') },
  ];

  return (
    <div data-testid="admin-moderation">
      <Tabs tabs={statusTabs} value={filter} onChange={setFilter} label={t('web.admin.moderation.filter.label')} />
      <DataTable<AdminModerationItem>
        title={t('web.admin.moderation.list')}
        rows={visible}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
