import { useI18n } from '@heyta/i18n/provider';

import { ICON_SIZE } from '@heyta/design-system';
import { MetricGrid, StatCard } from '../../../components/hta/index.js';
import { ADMIN_NAV_GROUPS } from '../nav.js';

import type { AdminStoreState } from '../store.js';

import { formatMoney } from './shared.js';

/**
 * 概览：只读统计卡。数据全部来自 `GET /api/admin/overview`（`AdminOverview`），这里一个数都不算。
 *
 * 布局（对齐 X-C 概览 KPI 条）：顶部 7 分类快捷入口 + 三条关键比率，然后**所有指标卡扁平成一个
 * 等宽网格**（`MetricGrid` 用 `auto-fill`，卡等宽等距、随宽度自动铺满、不折行参差），不再按域分段堆叠。
 * label 自身带域语义（用户总数 / 有效订阅 / 订单总数…），不需要额外分组标题。
 */
export function OverviewSection({
  store,
}: {
  store: AdminStoreState;
}): React.JSX.Element | null {
  const { t } = useI18n();
  const overview = store.overview;
  if (overview === null) return null;

  const { users, subscriptions, orders, coupons, invites } = overview;
  const rate = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');
  const rates = [
    { label: t('web.admin.overview.users.verified'), pct: rate(users.verified, users.total) },
    { label: t('web.admin.overview.subs.active'), pct: rate(subscriptions.active, subscriptions.total) },
    { label: t('web.admin.overview.coupons.enabled'), pct: rate(coupons.enabled, coupons.total) },
  ];

  return (
    <div data-testid="admin-overview">
      <div className="hta-quicknav">
        {ADMIN_NAV_GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const first = group.entries[0];
          if (first === undefined) return null;
          return (
            <button
              key={group.id}
              type="button"
              className="hta-quicknav__item"
              onClick={() => store.setActiveTab(first.key)}
            >
              <GroupIcon size={ICON_SIZE.sm} aria-hidden="true" />
              <span>{t(group.labelKey)}</span>
            </button>
          );
        })}
      </div>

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
        <StatCard label={t('web.admin.overview.users.total')} value={users.total} />
        <StatCard label={t('web.admin.overview.users.verified')} value={users.verified} />
        <StatCard label={t('web.admin.overview.users.admins')} value={users.admins} />
        <StatCard label={t('web.admin.overview.users.locked')} value={users.locked} />
        <StatCard label={t('web.admin.overview.subs.total')} value={subscriptions.total} />
        <StatCard label={t('web.admin.overview.subs.active')} value={subscriptions.active} />
        <StatCard label={t('web.admin.overview.orders.total')} value={orders.total} />
        {orders.paidByCurrency.map((row) => (
          <StatCard
            key={row.currency}
            label={t('web.admin.overview.orders.revenue')}
            value={formatMoney(row.revenueMinor, row.currency)}
          />
        ))}
        <StatCard label={t('web.admin.overview.coupons.total')} value={coupons.total} />
        <StatCard label={t('web.admin.overview.coupons.enabled')} value={coupons.enabled} />
        <StatCard label={t('web.admin.overview.coupons.used')} value={coupons.settledRedemptions} />
        <StatCard label={t('web.admin.overview.invites.codes')} value={invites.codes} />
        <StatCard label={t('web.admin.overview.invites.codesDisabled')} value={invites.codesDisabled} />
        <StatCard label={t('web.admin.overview.invites.referrals')} value={invites.referrals} />
        <StatCard label={t('web.admin.overview.invites.activated')} value={invites.referralsActivated} />
        <StatCard label={t('web.admin.overview.invites.referralsRewarded')} value={invites.referralsRewarded} />
      </MetricGrid>
    </div>
  );
}
