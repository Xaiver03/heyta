import { useState } from 'react';
import { useI18n } from '@heyta/i18n/provider';

import { MetricGrid, StatCard } from '../../../components/hta/index.js';

import type { AdminStoreState } from '../store.js';

import { formatMoney } from './shared.js';
import { AnalyticsSection } from './AnalyticsSection.js';

/**
 * 概览：只读核心 KPI。数据全部来自 `GET /api/admin/overview`，一个数都不算。
 *
 * 参考 Vercel dashboard 的 Card 版式：只放**核心指标大卡**（大数字 + 大留白 + 10px 圆角 + 发丝线 + 极轻阴影），
 * 不再把每个域的细分数字全平铺堆一屏（细分在各子菜单里看）。顶部保留 7 分类快捷入口与三条关键比率。
 */
export function OverviewSection({
  store,
}: {
  store: AdminStoreState;
}): React.JSX.Element | null {
  const { t } = useI18n();
  const [view, setView] = useState<'overview' | 'analytics'>(store.activeTab === 'analytics' ? 'analytics' : 'overview');
  const tabs = (
    <div className="hta-subtabs" role="tablist">
      <button type="button" role="tab" aria-selected={view === 'overview'} className={`hta-subtab${view === 'overview' ? ' hta-subtab--active' : ''}`} onClick={() => setView('overview')}>{t('web.admin.tab.overview')}</button>
      <button type="button" role="tab" aria-selected={view === 'analytics'} className={`hta-subtab${view === 'analytics' ? ' hta-subtab--active' : ''}`} onClick={() => { setView('analytics'); void store.loadRetention(); }}>{t('web.admin.tab.analytics')}</button>
    </div>
  );
  const overview = store.overview;
  if (view === 'analytics') {
    return (
      <div data-testid="admin-overview">
        {tabs}
        <AnalyticsSection store={store} />
      </div>
    );
  }
  if (overview === null) return null;

  const { users, subscriptions, orders, coupons, invites } = overview;
  const rate = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');
  const rates = [
    { label: t('web.admin.overview.users.verified'), pct: rate(users.verified, users.total) },
    { label: t('web.admin.overview.subs.active'), pct: rate(subscriptions.active, subscriptions.total) },
    { label: t('web.admin.overview.coupons.enabled'), pct: rate(coupons.enabled, coupons.total) },
  ];

  const kpis = [
    { label: t('web.admin.overview.users.total'), value: users.total },
    { label: t('web.admin.overview.subs.active'), value: subscriptions.active },
    { label: t('web.admin.overview.orders.total'), value: orders.total },
    { label: t('web.admin.overview.coupons.total'), value: coupons.total },
    { label: t('web.admin.overview.coupons.used'), value: coupons.settledRedemptions },
    { label: t('web.admin.overview.invites.referrals'), value: invites.referrals },
  ];

  return (
    <div data-testid="admin-overview">
      {tabs}

      <div className="hta-ovrate">
        {rates.map((r) => (
          <div key={r.label} className="hta-ovrate__item">
            <div className="hta-ovrate__head">
              <span>{r.label}</span>
              <span className="hta-ovrate__pct">{r.pct}</span>
            </div>
            <div className="hta-ovrate__track">
              <span className="hta-ovrate__fill" style={{ inlineSize: r.pct }} />
            </div>
          </div>
        ))}
      </div>

      <MetricGrid>
        {kpis.map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} />
        ))}
        {orders.paidByCurrency.map((row) => (
          <StatCard
            key={row.currency}
            label={t('web.admin.overview.orders.revenue')}
            value={formatMoney(row.revenueMinor, row.currency)}
          />
        ))}
      </MetricGrid>
    </div>
  );
}
