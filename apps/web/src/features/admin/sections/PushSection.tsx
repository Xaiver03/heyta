import { useState } from 'react';

import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { Button } from '../../../components/hta/Button.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';

import { FormField } from '../../../lib/form/FormField.js';

type PushStatus = 'draft' | 'sent';

interface PushRow {
  readonly id: number;
  readonly title: string;
  readonly target: string;
  readonly status: PushStatus;
}

/**
 * 触达与推送（营销运营）。当前为前端骨架：推送任务列表 + 新建推送，数据留后端 admin 接口位。
 */
export function PushSection() {
  const { t } = useI18n();
  const [rows, setRows] = useState<PushRow[]>([]);
  const [title, setTitle] = useState('');

  const columns: readonly DataTableColumn<PushRow>[] = [
    { key: 'title', header: t('web.admin.push.col.title'), render: (r) => r.title },
    { key: 'target', header: t('web.admin.push.col.target'), render: (r) => r.target },
    {
      key: 'status',
      header: t('web.admin.push.col.status'),
      render: (r) => (
        <Badge tone={r.status === 'sent' ? 'success' : 'neutral'}>
          {t(`web.admin.push.status.${r.status}` as MessageKey)}
        </Badge>
      ),
    },
  ];

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (title.trim().length === 0) return;
    setRows((prev) => [...prev, { id: Date.now(), title: title.trim(), target: t('web.admin.push.target.all'), status: 'draft' }]);
    setTitle('');
  };

  return (
    <div data-testid="admin-push">
      <h4 className="ht-settings__admin-h5">{t('web.admin.push.create')}</h4>
      <form className="ht-settings__admin-detail" onSubmit={submit}>
        <FormField id="admin-push-title" label={t('web.admin.push.field.title')}>
          {(fieldProps) => (
            <input {...fieldProps} type="text" value={title} onChange={(event) => setTitle(event.target.value)} />
          )}
        </FormField>
        <Button type="submit" tone="primary">
          {t('web.admin.push.send')}
        </Button>
      </form>

      <DataTable<PushRow>
        title={t('web.admin.push.list')}
        rows={rows}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
