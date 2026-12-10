import { ICON_SIZE } from '@heyta/design-system';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';
import {
  ArrowRight,
  Bot,
  ChartColumn,
  CreditCard,
  Receipt,
  TicketPercent,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { MetricGrid, StatCard } from '../../../components/hta/index.js';

import type { AdminStoreState, AdminTab } from '../store.js';

import { formatMoney } from './shared.js';

interface QuickEntry {
  readonly tab: AdminTab;
  readonly labelKey: MessageKey;
  readonly icon: LucideIcon;
}

const QUICK_ENTRIES: readonly QuickEntry[] = [
  { tab: 'users', labelKey: 'web.admin.menu.users', icon: Users },
  { tab: 'subscriptions', labelKey: 'web.admin.menu.subscriptions', icon: CreditCard },
  { tab: 'revenue', labelKey: 'web.admin.menu.billing', icon: ChartColumn },
  { tab: 'ai-gateway', labelKey: 'web.admin.tab.aiGateway', icon: Bot },
];

/**
 * 控制台概览（对齐创业OS `AdminDashboard` 版式）：
 * - 核心指标 4 列 KPI 卡片（用户 / 有效订阅 / 订单 / 已付营收）
 * - 下半双栏：左列「订阅状态分布 + 优惠与邀请汇总」，右列「2×2 快捷入口」
 * - 全部读数直接来自 `GET /api/admin/overview`，不伪造口径、不画误导性进度条。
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

  const paidOrdersCount = orders.paidByCurrency.reduce((sum, row) => sum + row.paidOrders, 0);
  const primaryRevenue = orders.paidByCurrency[0];
  const revenueDisplay =
    primaryRevenue === undefined
      ? formatMoney(0, 'CNY')
      : formatMoney(primaryRevenue.revenueMinor, primaryRevenue.currency);
  const revenueSub =
    orders.paidByCurrency.length === 0
      ? t('web.admin.overview.emptyCurrency')
      : orders.paidByCurrency
          .map((row) => `${row.currency} ${formatMoney(row.revenueMinor, row.currency)}`)
          .join(' · ');

  return (
    <div className="hta-overview" data-testid="admin-overview">
      <section className="hta-group">
        <h2 className="hta-group__title ht-type-panel-title">{t('web.admin.overview.section.core')}</h2>
        <MetricGrid>
          <StatCard
            label={t('web.admin.overview.users.total')}
            value={users.total}
            icon={<Users size={ICON_SIZE.xs} />}
            trend={t('web.admin.overview.users.sub', {
              verified: users.verified,
              locked: users.locked,
            })}
            tone={users.locked > 0 ? 'warning' : 'default'}
          />
          <StatCard
            label={t('web.admin.overview.subs.active')}
            value={subscriptions.active}
            icon={<CreditCard size={ICON_SIZE.xs} />}
            trend={t('web.admin.overview.subs.sub', { total: subscriptions.total })}
            tone={subscriptions.active > 0 ? 'success' : 'default'}
          />
          <StatCard
            label={t('web.admin.overview.orders.total')}
            value={orders.total}
            icon={<Receipt size={ICON_SIZE.xs} />}
            trend={t('web.admin.overview.orders.sub', { paid: paidOrdersCount })}
          />
          <StatCard
            label={t('web.admin.overview.orders.revenue')}
            value={revenueDisplay}
            icon={<ChartColumn size={ICON_SIZE.xs} />}
            trend={revenueSub}
          />
        </MetricGrid>
      </section>

      <div className="hta-overview-split">
        <section className="hta-panel-card">
          <div className="hta-panel-card__head">
            <h2 className="hta-panel-card__title">
              <CreditCard size={ICON_SIZE.xs} aria-hidden="true" />
              <span>{t('web.admin.overview.section.subs')}</span>
            </h2>
            <button
              type="button"
              className="hta-panel-card__link"
              onClick={() => store.setActiveTab('subscriptions')}
            >
              <span>{t('web.admin.overview.viewAll')}</span>
              <ArrowRight size={ICON_SIZE.xs} aria-hidden="true" />
            </button>
          </div>
          <div className="hta-panel-card__body">
            {subscriptions.byStatus.length === 0 ? (
              <p className="hta-panel-card__empty">{t('web.admin.list.none')}</p>
            ) : (
              <ul className="hta-kv-list">
                {subscriptions.byStatus.map((row) => (
                  <li key={row.status ?? 'null'} className="hta-kv-list__row">
                    <span className="hta-kv-list__label">{row.status ?? '—'}</span>
                    <span className="hta-kv-list__val">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="hta-panel-card__divider" />

            <div className="hta-panel-card__subhead ht-type-group-label">
              <TicketPercent size={ICON_SIZE.xs} aria-hidden="true" />
              <span>{t('web.admin.overview.section.growth')}</span>
              <button
                type="button"
                className="hta-panel-card__link"
                onClick={() => store.setActiveTab('coupons')}
              >
                <span>{t('web.admin.overview.viewAll')}</span>
                <ArrowRight size={ICON_SIZE.xs} aria-hidden="true" />
              </button>
            </div>
            <ul className="hta-kv-list">
              <li className="hta-kv-list__row">
                <span className="hta-kv-list__label">{t('web.admin.overview.coupons.total')}</span>
                <span className="hta-kv-list__val">
                  {coupons.total}
                  <span className="hta-kv-list__meta ht-type-row-meta">
                    {t('web.admin.overview.coupons.sub', {
                      enabled: coupons.enabled,
                      used: coupons.settledRedemptions,
                    })}
                  </span>
                </span>
              </li>
              <li className="hta-kv-list__row">
                <span className="hta-kv-list__label">{t('web.admin.overview.invites.referrals')}</span>
                <span className="hta-kv-list__val">
                  {invites.referrals}
                  <span className="hta-kv-list__meta ht-type-row-meta">
                    {t('web.admin.overview.invites.sub', {
                      codes: invites.codes,
                      activated: invites.referralsActivated,
                    })}
                  </span>
                </span>
              </li>
            </ul>
          </div>
        </section>

        <section className="hta-panel-card">
          <div className="hta-panel-card__head">
            <h2 className="hta-panel-card__title">{t('web.admin.overview.section.quick')}</h2>
          </div>
          <div className="hta-panel-card__body">
            <div className="hta-quickgrid">
              {QUICK_ENTRIES.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    className="hta-quickcard"
                    onClick={() => store.setActiveTab(item.tab)}
                  >
                    <span className="hta-quickcard__icon" aria-hidden="true">
                      <Icon size={ICON_SIZE.sm} />
                    </span>
                    <span className="hta-quickcard__label">{t(item.labelKey)}</span>
                    <ArrowRight size={ICON_SIZE.xs} className="hta-quickcard__arrow" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
