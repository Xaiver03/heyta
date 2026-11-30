import { useI18n } from '@heyta/i18n/provider';

import { ICON_SIZE } from '@heyta/design-system';
import { MetricGrid, StatCard } from '../../../components/hta/index.js';
import { ADMIN_NAV_GROUPS } from '../nav.js';

import type { AdminStoreState } from '../store.js';

import { formatMoney } from './shared.js';

/**
 * 概览：按域（用户 / 订阅 / 订单 / 优惠码 / 邀请）分组的**只读**统计卡。
 *
 * 🔴 这里一个数都不算：全部来自 `GET /api/admin/overview`（`AdminOverview`）。
 * 纯只读页 —— 没有任何写操作。
 *
 * 布局：每个域是一段 `hta-group`（`display:flex;
 * flex-direction:column; gap`）纵向分组容器，组标题走 `hta-group__title`，
 * 指标卡走共享 `MetricGrid` + `StatCard`。本仓没有通用的「纵向栈」类，分组容器
 * 只能复用既有分组类 —— 不在 features 里写内联样式，也不在此单文件改动范围内新增 CSS。
 */
function StatusBars({ rows, total }: { rows: readonly { status: string; count: number }[]; total: number }) {
  return (
    <div className="hta-statusbars">
      {rows.map((row) => {
        const pct = total > 0 ? `${Math.round((row.count / total) * 100)}%` : '0%';
        return (
          <div key={row.status} className="hta-statusbars__row">
            <span className="hta-statusbars__label">{row.status}</span>
            <span className="hta-statusbars__track">
              <span className="hta-statusbars__fill" style={{ inlineSize: pct }} />
            </span>
            <span className="hta-statusbars__val">{row.count}</span>
          </div>
        );
      })}
    </div>
  );
}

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
      {/* 用户 */}
      <section className="hta-group">
        <h5 className="hta-group__title">{t('web.admin.tab.users')}</h5>
        <MetricGrid>
          <StatCard label={t('web.admin.overview.users.total')} value={users.total} />
          <StatCard label={t('web.admin.overview.users.verified')} value={users.verified} />
          <StatCard label={t('web.admin.overview.users.admins')} value={users.admins} />
          <StatCard label={t('web.admin.overview.users.locked')} value={users.locked} />
        </MetricGrid>
      </section>

      {/* 订阅 */}
      <section className="hta-group">
        <h5 className="hta-group__title">{t('web.admin.tab.subscriptions')}</h5>
        <MetricGrid>
          <StatCard label={t('web.admin.overview.subs.total')} value={subscriptions.total} />
          <StatCard label={t('web.admin.overview.subs.active')} value={subscriptions.active} />
        </MetricGrid>
        {subscriptions.byStatus.length === 0 ? null : (
          <>
            <StatusBars
              rows={subscriptions.byStatus.map((r) => ({ status: r.status ?? '—', count: r.count }))}
              total={subscriptions.total}
            />
          </>
        )}
      </section>

      {/* 订单 */}
      <section className="hta-group">
        <h5 className="hta-group__title">{t('web.admin.tab.orders')}</h5>
        <MetricGrid>
          <StatCard label={t('web.admin.overview.orders.total')} value={orders.total} />
        </MetricGrid>
        {orders.byStatus.length === 0 ? null : (
          <>
            <StatusBars rows={orders.byStatus.map((r) => ({ status: r.status, count: r.count }))} total={orders.total} />
          </>
        )}
        {orders.paidByCurrency.length === 0 ? null : (
          <>
            <MetricGrid>
              {orders.paidByCurrency.map((row) => (
                <StatCard
                  key={row.currency}
                  label={t('web.admin.overview.orders.revenue')}
                  value={formatMoney(row.revenueMinor, row.currency)}
                />
              ))}
            </MetricGrid>
          </>
        )}
      </section>

      {/* 优惠码 */}
      <section className="hta-group">
        <h5 className="hta-group__title">{t('web.admin.tab.coupons')}</h5>
        <MetricGrid>
          <StatCard label={t('web.admin.overview.coupons.total')} value={coupons.total} />
          <StatCard label={t('web.admin.overview.coupons.enabled')} value={coupons.enabled} />
          <StatCard
            label={t('web.admin.overview.coupons.used')}
            value={coupons.settledRedemptions}
          />
        </MetricGrid>
      </section>

      {/* 邀请 */}
      <section className="hta-group">
        <h5 className="hta-group__title">{t('web.admin.tab.invites')}</h5>
        <MetricGrid>
          <StatCard label={t('web.admin.overview.invites.codes')} value={invites.codes} />
          <StatCard
            label={t('web.admin.overview.invites.codesDisabled')}
            value={invites.codesDisabled}
          />
          <StatCard label={t('web.admin.overview.invites.referrals')} value={invites.referrals} />
          <StatCard
            label={t('web.admin.overview.invites.activated')}
            value={invites.referralsActivated}
          />
          <StatCard
            label={t('web.admin.overview.invites.referralsRewarded')}
            value={invites.referralsRewarded}
          />
        </MetricGrid>
      </section>
    </div>
  );
}
