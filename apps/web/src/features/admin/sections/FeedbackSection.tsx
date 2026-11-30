import { useState } from 'react';

import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import { Select } from '../../../components/hta/Select.js';

type FeedbackStatus = 'open' | 'progress' | 'closed';

interface FeedbackRow {
  readonly id: number;
  readonly title: string;
  readonly user: string;
  readonly kind: string;
  readonly status: FeedbackStatus;
  readonly at: string;
}

const STATUSES: readonly FeedbackStatus[] = ['open', 'progress', 'closed'];

/**
 * 帮助与反馈（运营处理）。当前为前端骨架：反馈列表 + 状态筛选，数据留后端 admin 接口位。
 */
export function FeedbackSection() {
  const { t } = useI18n();
  const [rows] = useState<FeedbackRow[]>([]);
  const [filter, setFilter] = useState<string>('all');

  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  const statusTone: Record<FeedbackStatus, 'success' | 'neutral'> = {
    open: 'success',
    progress: 'neutral',
    closed: 'neutral',
  };

  const columns: readonly DataTableColumn<FeedbackRow>[] = [
    { key: 'title', header: t('web.admin.feedback.col.title'), render: (r) => r.title },
    { key: 'user', header: t('web.admin.feedback.col.user'), render: (r) => r.user },
    { key: 'kind', header: t('web.admin.feedback.col.kind'), render: (r) => r.kind },
    {
      key: 'status',
      header: t('web.admin.feedback.col.status'),
      render: (r) => (
        <Badge tone={statusTone[r.status]}>{t(`web.admin.feedback.status.${r.status}` as MessageKey)}</Badge>
      ),
    },
    { key: 'at', header: t('web.admin.feedback.col.at'), render: (r) => r.at },
  ];

  const filterOptions = [
    { value: 'all', label: t('web.admin.feedback.filter.all') },
    ...STATUSES.map((s) => ({ value: s, label: t(`web.admin.feedback.status.${s}` as MessageKey) })),
  ];

  return (
    <div data-testid="admin-feedback">
      <div className="ht-settings__admin-filterbar">
        <Select
          id="admin-feedback-filter"
          label={t('web.admin.feedback.filter.label')}
          value={filter}
          onChange={setFilter}
          options={filterOptions}
        />
      </div>

      <DataTable<FeedbackRow>
        title={t('web.admin.feedback.list')}
        rows={visible}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
