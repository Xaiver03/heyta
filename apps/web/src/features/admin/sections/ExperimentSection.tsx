import type { AdminExperimentItem } from '@heyta/app-host';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import type { AdminStoreState } from '../store.js';

const STATUS_TONE: Record<string, 'success' | 'neutral'> = {
  running: 'success',
  draft: 'neutral',
  done: 'neutral',
};

/**
 * A/B 实验。真实数据来自 GET /api/admin/experiments。
 */
export function ExperimentSection({ store }: { store: AdminStoreState }) {
  const { t } = useI18n();
  const rows: readonly AdminExperimentItem[] = store.experiments?.items ?? [];

  const columns: readonly DataTableColumn<AdminExperimentItem>[] = [
    { key: 'name', header: t('web.admin.experiment.col.name'), render: (r) => r.name },
    { key: 'hypothesis', header: t('web.admin.experiment.col.hypothesis'), render: (r) => r.hypothesis },
    {
      key: 'status',
      header: t('web.admin.experiment.col.status'),
      render: (r) => (
        <Badge tone={STATUS_TONE[r.status] ?? 'neutral'}>
          {t(`web.admin.experiment.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
    { key: 'lift', header: t('web.admin.experiment.col.lift'), render: (r) => r.lift },
  ];

  return (
    <div data-testid="admin-experiment">
      <DataTable<AdminExperimentItem>
        title={t('web.admin.experiment.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
