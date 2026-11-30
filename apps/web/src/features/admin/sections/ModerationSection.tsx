import { useState } from 'react';

import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

type ModerationStatus = 'pending' | 'approved' | 'rejected';

interface ModerationRow {
  readonly id: number;
  readonly item: string;
  readonly author: string;
  readonly kind: string;
  readonly status: ModerationStatus;
  readonly at: string;
}

/**
 * 内容审核（运营）。当前为前端骨架：待审队列列表，数据留后端 admin 接口位。
 */
export function ModerationSection() {
  const { t } = useI18n();
  const [rows] = useState<ModerationRow[]>([]);

  const statusTone: Record<ModerationStatus, 'success' | 'neutral'> = {
    pending: 'neutral',
    approved: 'success',
    rejected: 'neutral',
  };

  const columns: readonly DataTableColumn<ModerationRow>[] = [
    { key: 'item', header: t('web.admin.moderation.col.item'), render: (r) => r.item },
    { key: 'author', header: t('web.admin.moderation.col.author'), render: (r) => r.author },
    { key: 'kind', header: t('web.admin.moderation.col.kind'), render: (r) => r.kind },
    {
      key: 'status',
      header: t('web.admin.moderation.col.status'),
      render: (r) => (
        <Badge tone={statusTone[r.status]}>
          {t(`web.admin.moderation.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
    { key: 'at', header: t('web.admin.moderation.col.at'), render: (r) => r.at },
  ];

  return (
    <div data-testid="admin-moderation">
      <DataTable<ModerationRow>
        title={t('web.admin.moderation.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
