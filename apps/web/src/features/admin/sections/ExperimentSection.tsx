import { useState } from 'react';

import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

type ExperimentStatus = 'draft' | 'running' | 'done';

interface ExperimentRow {
  readonly id: number;
  readonly name: string;
  readonly hypothesis: string;
  readonly status: ExperimentStatus;
  readonly lift: string;
}

/**
 * A/B 实验（营销增长）。当前为前端骨架：实验列表，数据留后端 admin 接口位。
 */
export function ExperimentSection() {
  const { t } = useI18n();
  const [rows] = useState<ExperimentRow[]>([]);

  const statusTone: Record<ExperimentStatus, 'success' | 'neutral'> = {
    draft: 'neutral',
    running: 'success',
    done: 'neutral',
  };

  const columns: readonly DataTableColumn<ExperimentRow>[] = [
    { key: 'name', header: t('web.admin.experiment.col.name'), render: (r) => r.name },
    { key: 'hypothesis', header: t('web.admin.experiment.col.hypothesis'), render: (r) => r.hypothesis },
    {
      key: 'status',
      header: t('web.admin.experiment.col.status'),
      render: (r) => (
        <Badge tone={statusTone[r.status]}>
          {t(`web.admin.experiment.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
    { key: 'lift', header: t('web.admin.experiment.col.lift'), render: (r) => r.lift },
  ];

  return (
    <div data-testid="admin-experiment">
      <DataTable<ExperimentRow>
        title={t('web.admin.experiment.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
