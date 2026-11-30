import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface PlanRow {
  readonly id: number;
  readonly name: string;
  readonly price: string;
  readonly cycle: string;
  readonly subs: number;
  readonly active: boolean;
}

/**
 * 套餐与方案（商业化）。当前为前端骨架：套餐列表，数据留后端 admin 接口位。
 */
export function PlansSection() {
  const { t } = useI18n();
  const [rows] = useState<PlanRow[]>([]);

  const columns: readonly DataTableColumn<PlanRow>[] = [
    { key: 'name', header: t('web.admin.plans.col.name'), render: (r) => r.name },
    { key: 'price', header: t('web.admin.plans.col.price'), render: (r) => r.price },
    { key: 'cycle', header: t('web.admin.plans.col.cycle'), render: (r) => r.cycle },
    { key: 'subs', header: t('web.admin.plans.col.subs'), render: (r) => String(r.subs) },
    {
      key: 'active',
      header: t('web.admin.plans.col.status'),
      render: (r) => (
        <Badge tone={r.active ? 'success' : 'neutral'}>
          {t(r.active ? 'web.admin.plans.status.on' : 'web.admin.plans.status.off')}
        </Badge>
      ),
    },
  ];

  return (
    <div data-testid="admin-plans">
      <DataTable<PlanRow>
        title={t('web.admin.plans.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
