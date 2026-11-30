import { useState } from 'react';

import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Badge } from '../../../components/hta/Badge.js';
import { Button } from '../../../components/hta/Button.js';
import { DataTable, type DataTableColumn } from '../../../components/hta/DataTable.js';
import { Select } from '../../../components/hta/Select.js';
import { Tabs } from '../../../components/hta/Tabs.js';

import { FormField } from '../../../lib/form/FormField.js';

type CampaignStatus = 'draft' | 'active' | 'ended';

interface CampaignRow {
  readonly id: number;
  readonly name: string;
  readonly typeKey: MessageKey;
  readonly status: CampaignStatus;
  readonly discount: string;
}

const CAMPAIGN_TYPE_KEYS: readonly MessageKey[] = [
  'web.admin.marketing.type.fullReduction',
  'web.admin.marketing.type.firstOrder',
  'web.admin.marketing.type.winback',
  'web.admin.marketing.type.referral',
];

/**
 * 营销活动（运营动作）。当前为前端骨架：
 * 列表 + 新建活动表单，数据暂存本地 state；真实活动数据与投放依赖后端 admin 接口（后续接入）。
 */
export function MarketingSection() {
  const { t } = useI18n();
  const [rows, setRows] = useState<CampaignRow[]>([]);
  const [name, setName] = useState('');
  const [typeKey, setTypeKey] = useState<MessageKey>('web.admin.marketing.type.fullReduction');
  const [discount, setDiscount] = useState('');
  const [filter, setFilter] = useState<string>('all');

  const typeOptions = CAMPAIGN_TYPE_KEYS.map((key) => ({ value: key as string, label: t(key) }));

  const statusTone: Record<CampaignStatus, 'success' | 'neutral'> = {
    draft: 'neutral',
    active: 'success',
    ended: 'neutral',
  };

  const columns: readonly DataTableColumn<CampaignRow>[] = [
    { key: 'name', header: t('web.admin.marketing.col.name'), render: (r) => r.name },
    { key: 'type', header: t('web.admin.marketing.col.type'), render: (r) => t(r.typeKey) },
    {
      key: 'status',
      header: t('web.admin.marketing.col.status'),
      render: (r) => (
        <Badge tone={statusTone[r.status]}>{t(`web.admin.marketing.status.${r.status}` as MessageKey)}</Badge>
      ),
    },
    { key: 'discount', header: t('web.admin.marketing.col.discount'), render: (r) => r.discount },
  ];

  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
  const statusTabs = [
    { key: 'all', label: t('web.admin.marketing.filter.all') },
    { key: 'active', label: t('web.admin.marketing.status.active') },
    { key: 'draft', label: t('web.admin.marketing.status.draft') },
    { key: 'ended', label: t('web.admin.marketing.status.ended') },
  ];

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (name.trim().length === 0) return;
    setRows((prev) => [
      ...prev,
      { id: Date.now(), name: name.trim(), typeKey, status: 'draft', discount: discount.trim().length > 0 ? discount.trim() : '—' },
    ]);
    setName('');
    setDiscount('');
  };

  return (
    <div data-testid="admin-marketing">
      <h4 className="ht-settings__admin-h5">{t('web.admin.marketing.create')}</h4>
      <form className="ht-settings__admin-detail" onSubmit={submit}>
        <FormField id="admin-campaign-name" label={t('web.admin.marketing.field.name')}>
          {(fieldProps) => (
            <input
              {...fieldProps}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </FormField>

        <Select
          id="admin-campaign-type"
          label={t('web.admin.marketing.field.type')}
          value={typeKey}
          onChange={(value) => setTypeKey(value as MessageKey)}
          options={typeOptions}
        />

        <FormField id="admin-campaign-discount" label={t('web.admin.marketing.field.discount')}>
          {(fieldProps) => (
            <input
              {...fieldProps}
              type="text"
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
            />
          )}
        </FormField>

        <Button type="submit" tone="primary">
          {t('web.admin.marketing.createBtn')}
        </Button>
      </form>

      <Tabs tabs={statusTabs} value={filter} onChange={setFilter} label={t('web.admin.marketing.filter.label')} />

      <DataTable<CampaignRow>
        title={t('web.admin.marketing.list')}
        rows={visible}
        columns={columns}
        rowKey={(row) => String(row.id)}
        emptyTitle={t('web.admin.list.none')}
      />
    </div>
  );
}
