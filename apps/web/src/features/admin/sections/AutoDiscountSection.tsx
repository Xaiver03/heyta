import { useState } from 'react';

import { useI18n } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

interface AutoDiscountRow {
  readonly id: number;
  readonly name: string;
  readonly condition: string;
  readonly off: string;
  readonly active: boolean;
}

/**
 * 优惠自动折扣（营销）。当前为前端骨架：自动折扣规则列表，数据留后端 admin 接口位。
 */
export function AutoDiscountSection() {
  const { t } = useI18n();
  const [rows] = useState<AutoDiscountRow[]>([]);

  const columns: readonly DataTableColumn<AutoDiscountRow>[] = [
    { key: 'name', header: t('web.admin.autodiscount.col.name'), render: (r) => r.name },
    { key: 'condition', header: t('web.admin.autodiscount.col.condition'), render: (r) => r.condition },
    { key: 'off', header: t('web.admin.autodiscount.col.off'), render: (r) => r.off },
    {
      key: 'active',
      header: t('web.admin.autodiscount.col.status'),
      render: (r) => (
        <Badge tone={r.active ? 'success' : 'neutral'}>
          {t(r.active ? 'web.admin.autodiscount.status.on' : 'web.admin.autodiscount.status.off')}
        </Badge>
      ),
    },
  ];

  return (
    <div data-testid="admin-autodiscount">
      <DataTable<AutoDiscountRow>
        title={t('web.admin.autodiscount.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
