import { Skeleton } from '@heyta/ui';
/**
 * 独立后台页（`/admin`）。
 * =======================
 *
 * 依据：[`docs/adr/0038-admin-console-scope.md`](../../../../docs/adr/0038-admin-console-scope.md) §2 第一条
 * —— 后台是**主应用里的一个受保护子树**，不是第二个应用。这一页守的就是那条：
 * 复用同一个 bundle、同一份 design-system、同一个部署产物，
 * 只是给运营者一个**可以直接敲的地址**与一个全页的壳。
 *
 * ## 为什么不开一个独立 app / 独立子域名
 *
 * 那要再多一份要部署、要发版、要配 CORS 与证书的东西，而它换来的隔离是**假的**：
 * 真正的边界在服务端 `requireAdmin`（§4.3「服务端是唯一裁决者」）。
 * 前端拆成第二个应用，读到同一批数据的仍然是同一个账号的同一张表。
 *
 * ## 🔴 非管理员看到的是一句原因，不是空白，也不是后台结构
 *
 * 设置页里那个壳对非管理员**什么都不渲染**（`AdminPanel` 的 `return null`）——
 * 那里合理：普通用户不该在设置页里看见一格点进去全是 403 的面板。
 * 但这一页是**有人主动敲地址进来的**，空白会被读成"页面坏了"。
 * 所以这里按 `access` 给出原因，并把服务端那句原话念出来
 * （词条在 `web.admin.error.*`，界面不自己编一条更客气的说法）。
 *
 * 但**分区导航只对管理员画**（ADR-0078 D4，产品负责人 2026-10-30 拍板；
 * 2026-11-04 同一位负责人把它再收窄一次，见下面「默认就在场」那一节）：
 * 非管理员（含匿名）看不到后台有哪 11 个分区。
 *
 * ⚠️ 这些说明是**呈现**，不是安全措施：挡不住任何手工构造的请求，
 * 那本来由 `requireAdmin` 管。
 *
 * ## 这条路走起来不建本地库（ADR-0078）
 *
 * `/admin` 与主应用共用 bundle，但它在 `main.tsx` 里走**独立启动分支**：
 * 不初始化 op-log。它的数据全部是服务端 HTTP，而本地库是 OPFS 上的 SQLite ——
 * 主应用在另一张标签页里开着时，那条排他锁会让后台落进「无法初始化本地存储」。
 *
 * ## 未登录 / 会话过期 ⇒ 就地登录，而且**默认就在场**
 *
 * 这里挂的是**同一份** `AuthPanel`（`features/auth` 的唯一实现，自带 CSS 与
 * `HeytaUiProvider`），不是"跳回主应用 `?signin`"—— 那条路由本身要建本地库，
 * 会在本页刚绕开的那个锁上再撞一次。登录成功后重新 `probe()`（`clientOptions()`
 * 每次调用都现读令牌，所以那次重判一定用的是新会话）。
 *
 * 🔴 「先看到后台，再自己找那枚登录按钮」这一格已按产品负责人 2026-10-29 的话收窄：
 * 没会话的人进来第一眼就是登录面。只有他**主动**把登录面关掉，才退回
 * 「一句原因 + 一条出路」那一格（出路还是同一条，不是第二条）。
 * 追记写在 [ADR-0078](../../../../docs/adr/0078-admin-console-boots-without-local-store.md) 的 D4。
 *
 * ## 探测由 `AdminPanel` 拥有，不在这里重复
 *
 * 内容区**总是**挂 `<AdminPanel chrome="console" />`：它对非管理员返回 `null`，
 * 而它挂载那一次负责唯一的 `probe()`。这里若也探一次，同一页会打两次
 * `/api/admin/overview`，`access` 会被第二趟打回 `'checking'` ——
 * 表现是界面在"加载中 → 内容 → 加载中"之间抖一下，而抖会被读成"这页不稳"。
 */

import { ICON_SIZE } from '@heyta/design-system';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';
import { ArrowLeft, ChevronsLeft, LogIn, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AdminPanel } from './AdminPanel.js';
import { ADMIN_NAV_GROUPS } from './nav.js';
import { appEntryHref } from './route.js';
import { canSignInFrom, useAdminStore } from './store.js';
// 🔴 首启的隐私同意面板必须在这一页上也挂着 —— 见下面挂载点那条注释。
import { PrivacyConsentSheet } from '../privacy/PrivacyConsentSheet.js';
import { requireNetworkConsent } from '../privacy/store.js';
import { useNetworkAllowed } from '../privacy/use-network-allowed.js';
import { AuthPanel } from '../auth/AuthPanel.js';
import { useSyncStore } from '../sync/store.js';

export function AdminConsolePage(): React.JSX.Element {
  const { t } = useI18n();
  const store = useAdminStore();
  const access = store.access;
  const networkAllowed = useNetworkAllowed();
  const baseUrl = useSyncStore((s) => s.baseUrl);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginDismissed, setLoginDismissed] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const activeNav = ADMIN_NAV_GROUPS.find((g) => g.entries.some((e) => e.key === store.activeTab));

  // 🔴 admin 是独立启动壳（ADR-0078），且它一进来就要 probe（联网）。ADR-0086「冷启动不主动弹」
  //   在这是死锁：AdminPanel 要 networkAllowed 才挂载 → probe 才发 fetch → 闸门才打开隐私面板；
  //   未同意时既不挂载也不 fetch，隐私面板永不弹 → 永久 Loading。所以这里主动要求隐私决定。
  useEffect(() => {
    requireNetworkConsent();
  }, []);

  // 403 不给登录入口：那个人已经登录了，问题在权限（见 `canSignInFrom`）。
  const showSignIn = canSignInFrom(store.errorKey);
  // 🔴 没登录就**先落在登录界面**，不要他先看见后台再自己找那枚按钮
  // （产品负责人 2026-10-29 收窄 ADR-0078 D4 那格；追记写在那份 ADR 里）。
  // 只有他主动把登录面关掉，才退回"一句原因 + 一条出路"那一格。
  const forcedSignIn = networkAllowed && access !== 'admin' && showSignIn && !loginDismissed;

  return (
    <div className="ht-settings__console" data-testid="admin-console">
      <header className="ht-settings__console-bar">
        <h1 className="ht-settings__console-title ht-type-headline">
          <ShieldCheck size={ICON_SIZE.sm} aria-hidden="true" /> {t('web.admin.console.title')}
          {activeNav === undefined ? null : (
            <span className="ht-settings__console-crumb"> / {t(activeNav.labelKey)}</span>
          )}
        </h1>
        <div className="ht-settings__console-barActions">
          <button
            type="button"
            className="ht-settings__console-action"
            onClick={() => {
              void store.probe();
              void store.loadUsers({ offset: 0 });
            }}
          >
            <RefreshCw size={ICON_SIZE.xs} aria-hidden="true" /> {t('web.admin.retry')}
          </button>
          <a className="ht-settings__console-action" href={appEntryHref()}>
            <ArrowLeft size={ICON_SIZE.xs} aria-hidden="true" /> {t('web.admin.console.back')}
          </a>
        </div>
      </header>

      <div className="ht-settings__console-main">
        {/* 🔴 分区导航只对管理员画（ADR-0078 D4）。非管理员看到的是下面的原因块。 */}
        {access === 'admin' && (
          <nav className={`ht-settings__console-nav${navCollapsed ? ' ht-settings__console-nav--collapsed' : ''}`} aria-label={t('web.admin.console.navLabel')}>
            <div className="ht-settings__console-brand">
              <ShieldCheck size={ICON_SIZE.sm} aria-hidden="true" />
              <span>heyta</span>
            </div>
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.id} className="ht-settings__console-navGroup">
                <div className="ht-settings__console-navGroupLabel">{t(group.labelKey)}</div>
                {group.entries.map((entry) => {
                  const EntryIcon = entry.icon;
                  const current = store.activeTab === entry.key;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      className={`ht-settings__console-navItem${current ? ' ht-settings__console-navItem--current' : ''}`}
                      aria-current={current ? 'page' : undefined}
                      onClick={() => store.setActiveTab(entry.key)}
                    >
                      <EntryIcon size={ICON_SIZE.xs} aria-hidden="true" />
                      <span className="ht-settings__console-navItem-label">{t(entry.labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            ))}
            <button
              type="button"
              className="ht-settings__console-collapse"
              onClick={() => { setNavCollapsed((v) => !v); }}
              aria-label={t('web.admin.console.collapse')}
              aria-expanded={!navCollapsed}
            >
              <ChevronsLeft size={ICON_SIZE.xs} aria-hidden="true" />
              <span className="ht-settings__console-navItem-label">{t('web.admin.console.collapse')}</span>
            </button>
          </nav>
        )}

        <main className="ht-settings__console-content">
          {(!networkAllowed || access !== 'admin') && (
            <div className="ht-settings__console-status" data-testid="admin-console-status">
              {!networkAllowed || access === 'unknown' || access === 'checking' ? (
                <Skeleton rows={4} testID="admin-console-loading" />
              ) : (
                <>
                  <p className="ht-settings__hint">{t('web.admin.console.leadUnavailable')}</p>
                  {store.errorKey !== null && (
                    <p className="ht-settings__danger" data-testid="admin-console-reason">
                      {t(store.errorKey as MessageKey)}
                    </p>
                  )}
                  {showSignIn && !forcedSignIn && (
                    <button
                      type="button"
                      className="ht-settings__console-action"
                      data-testid="admin-console-signin"
                      onClick={() => setLoginOpen(true)}
                    >
                      <LogIn size={ICON_SIZE.xs} aria-hidden="true" />{' '}
                      {t('web.admin.console.signIn')}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {/* 同意闸门放行之后才挂载内容区（理由见 `useNetworkAllowed`）。
              非管理员时它自己返回 null —— 这一页由上面那块给出原因。 */}
          {networkAllowed && <AdminPanel chrome="console" />}
        </main>
      </div>

      {/*
       * 未登录 / 会话过期就地登录：同一份 `AuthPanel`，不跳回主应用（见文件头）。
       * 🔴 `forcedSignIn` 那一半就是"先拦截"那一条：没会话时它**自己就在场**，
       * 不等人去点；`loginOpen` 那一半是他关掉之后从「登录」那条出路重新打开的。
       */}
      {(forcedSignIn || loginOpen) && (
        <AuthPanel
          baseUrl={baseUrl}
          // 🔴 同一份登录实现，只换"这面替谁要凭据"那一层标签（负责人 2026-11-04：
          // 跟用户登录界面差不多，加上管理后台几个字）。词条用的是这页标题那一枚，不新造。
          brandLabel={t('web.admin.console.title')}
          // 管理后台面：飞书登录只放行管理员账号（服务端 `scope=admin` 裁决）。
          feishuScope="admin"
          onClose={() => {
            setLoginOpen(false);
            setLoginDismissed(true);
          }}
          onSignedIn={() => {
            setLoginOpen(false);
            setLoginDismissed(false);
            void store.probe();
          }}
        />
      )}

      {/*
       * 🔴 首启的隐私同意面板在这一页上**也**要挂着。
       *
       * 不是"顺手补一个浮层"，是一处会谎报故障的缺口：`App()` 里那个
       * "该问就 openSheet('first-launch')"的 effect 挂在**所有 hook 那一段**，
       * 我这页是在 hook 之后才整棵换掉的 —— 于是 store 里 `open` 已经是真，
       * 而面板没人画。表现是：全新浏览器打开 `/admin`，`window.fetch` 仍被
       * 同意闸门挡住（`features/privacy/consent-gate.ts`），后台于是报
       * 「连不上服务器，请检查网络后重试」—— 那是一句谎，真话是"你还没同意"。
       *
       * 复用同一个组件、同一个 store：这里**不重做**任何"要不要问"的判断。
       */}
      <PrivacyConsentSheet />
    </div>
  );
}
