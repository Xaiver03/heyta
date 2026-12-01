import { useState } from 'react';

import type { AdminCampaignItem } from '@heyta/app-host';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import { Tabs } from '../../../components/hta/Tabs.js';
import type { AdminStoreState } from '../store.js';

const STATUS_TONE: Record<string, 'success' | 'neutral'> = {
  active: 'success',
  draft: 'neutral',
  ended: 'neutral',
};

/**
 * 营销活动。真实数据来自 GET /api/admin/campaigns。
 */
export function MarketingSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<string>('all');
  const rows: readonly AdminCampaignItem[] = store.campaigns?.items ?? [];
  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  const columns: readonly DataTableColumn<AdminCampaignItem>[] = [
    { key: 'name', header: t('web.admin.marketing.col.name'), render: (r) => r.name },
    { key: 'type', header: t('web.admin.marketing.col.type'), render: (r) => r.type },
    { key: 'discount', header: t('web.admin.marketing.col.discount'), render: (r) => r.discount },
    {
      key: 'status',
      header: t('web.admin.marketing.col.status'),
      render: (r) => (
        <Badge tone={STATUS_TONE[r.status] ?? 'neutral'}>
          {t(`web.admin.marketing.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
  ];

  const statusTabs = [
    { key: 'all', label: t('web.admin.marketing.filter.all') },
    { key: 'active', label: t('web.admin.marketing.status.active') },
    { key: 'draft', label: t('web.admin.marketing.status.draft') },
    { key: 'ended', label: t('web.admin.marketing.status.ended') },
  ];

  return (
    <div data-testid="admin-marketing">
      <Tabs tabs={statusTabs} value={filter} onChange={setFilter} label={t('web.admin.marketing.filter.label')} />
      <DataTable<AdminCampaignItem>
        title={t('web.admin.marketing.list')}
        rows={visible}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
