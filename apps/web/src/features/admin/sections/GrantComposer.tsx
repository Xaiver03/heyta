/**
 * 「赠送订阅」的共享构成器 + 统一「用户选择器」。
 * =================================================
 *
 * 依据：ADR-0076（三种订阅发放）与产品口径「用户体系统一」。
 *
 * ## 为什么要有这两个组件
 *
 * 后台原来把同一个用户拆成三块互不相通的面：
 *   · 「订阅」页是只读台账，没地方赠送；
 *   · 「发放」页要**手抄账号编号**（一个纯数字框），不是从用户里挑人；
 *   · 用户详情里的入口又要**跳到发放页**再填一遍。
 *
 * 于是「给某个人赠送订阅」这件事，在他真正所在的地方（用户详情 / 订阅页）都做不了。
 * 这里把两件事抽出来、接到同一个用户表上：
 *   · `UserPicker` —— 从 `/api/admin/users`（与「用户」那一格同一张表）按邮箱搜人；
 *   · `GrantComposer` —— 档位 + 天数 + 理由 + 三个动作，**用户已确定**，不再填编号。
 *
 * 🔴 这一层**不判任何合法性**：能不能发这一档、天数界、动作前置，全部住在服务端
 * `subscription-grant-store.ts` 的三道闸门（与 `GrantsSection` 同一条纪律）。
 * 它只收集字符串 → 交给 store → 等一次读回。
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { ICON_SIZE } from '@heyta/design-system';
import { Search } from 'lucide-react';

import type { AdminGrantSku, AdminUserRow } from '@heyta/app-host';
import { useI18n, type MessageKey } from '@heyta/i18n/provider';

import { Button, InlineFeedback, Select, type SelectOption } from '../../../components/hta/index.js';
import { FormField } from '../../../lib/form/FormField.js';

import {
  EMPTY_GRANT_FORM,
  capabilityLabelKey,
  grantCodeKey,
  type AdminStoreState,
  type GrantFormInput,
} from '../store.js';

/**
 * 档位投影 → 下拉选项。`value` 是 `priceId`，`label` 念人类可读的档名（能力名拼），
 * 认不出的能力码原样念；不可交付的那一档**留在列表里**、只多一个后缀。
 *
 * 与 `GrantsSection` 里那段是同一件事 —— 抽到这里当唯一实现，免得两处漂移。
 */
export function buildSkuOptions(
  skus: readonly AdminGrantSku[] | undefined,
  t: (key: MessageKey, vars?: Record<string, string>) => string,
  unsellableSuffix: string,
): SelectOption[] {
  return (skus ?? []).map((sku) => {
    const readable = sku.grants
      .map((grant) => {
        const key = capabilityLabelKey(grant);
        return key === null ? grant : t(key);
      })
      .join(' · ');
    const name = readable === '' ? sku.priceId : `${sku.priceId} · ${readable}`;
    return {
      value: sku.priceId,
      label: sku.sellable ? name : `${name} · ${unsellableSuffix}`,
    };
  });
}

/**
 * 按邮箱/编号搜统一用户列表并选一个。
 *
 * `value` 是已选的 `userId`（字符串，空串=未选）；`onChange` 收到的是同一个字符串。
 * 它仍然保留一个「账号编号」数字框 —— 已知编号时可直接填；也可以走上面的搜索框，
 * 从匹配结果里挑人，两种方式写的是同一个值。
 */
export function UserPicker({
  store,
  id = 'admin-grant-user',
  value,
  onChange,
  layout = 'inline',
}: {
  store: AdminStoreState;
  id?: string;
  value: string;
  onChange: (value: string) => void;
  layout?: 'inline' | 'stacked';
}): React.JSX.Element {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdminUserRow[] | null>(null);
  const [pickedLabel, setPickedLabel] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q === '') {
      setResults(null);
      return;
    }
    let cancelled = false;
    const handle = setTimeout(() => {
      void (async () => {
        const items = await store.searchUsers(q);
        if (!cancelled) setResults(items);
      })();
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, store]);

  const resultOptions: SelectOption[] = (results ?? []).map((user) => ({
    value: String(user.id),
    label: `${user.email} · #${String(user.id)}`,
  }));
  const resultValue = results?.some((user) => String(user.id) === value) === true ? value : '';

  return (
    <>
      <FormField id={`${id}-search`} label={t('web.admin.grant.searchUser')} layout={layout}>
        {(field) => (
          <div className="hta-searchbar">
            <Search size={ICON_SIZE.xs} aria-hidden="true" className="hta-searchbar__icon" />
            <input
              {...field}
              className="hta-searchbar__input"
              type="search"
              placeholder={t('web.admin.grant.searchUser')}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
        )}
      </FormField>

      {results !== null && results.length > 0 && (
        <Select
          id={`${id}-results`}
          label={t('web.admin.grant.matchUser')}
          layout={layout}
          value={resultValue}
          placeholder={t('web.admin.grant.pickUser')}
          options={resultOptions}
          onChange={(picked) => {
            const hit = results.find((user) => String(user.id) === picked);
            onChange(picked);
            setPickedLabel(hit === undefined ? null : `${hit.email} · #${String(hit.id)}`);
          }}
        />
      )}

      <FormField id={id} label={t('web.admin.grant.user')} layout={layout}>
        {(field) => (
          <input
            {...field}
            className="ht-input"
            type="text"
            inputMode="numeric"
            value={value}
            onChange={(event) => {
              onChange(event.target.value);
              setPickedLabel(null);
            }}
          />
        )}
      </FormField>

      {value !== '' && (
        <p className="ht-settings__hint" data-testid={`${id}-selected`}>
          {t('web.admin.grant.selected', { label: pickedLabel ?? `#${value}` })}
        </p>
      )}
    </>
  );
}

/**
 * 「赠送订阅」构成器：档位 + 天数 + 理由 + 三个动作。**用户已确定**（`userId`）。
 *
 * 它是用户详情抽屉与订阅页抽屉里「直接赠送」的那一版；「发放」页那张表仍自己排，
 * 只在目标账号那一格换成 `UserPicker`（见 `GrantsSection`）。
 */
export function GrantComposer({
  store,
  userId,
  onDone,
  showFeedback = true,
  withUpgradeRevoke = true,
}: {
  store: AdminStoreState;
  /** 0 / NaN = 还没选人，赠送按钮禁用。 */
  userId: number;
  onDone?: () => void;
  /** 抽屉里若已有别处渲染 `store.feedback`，置 false 避免同一句念两遍。 */
  showFeedback?: boolean;
  withUpgradeRevoke?: boolean;
}): React.JSX.Element {
  const { t } = useI18n();
  const [form, setForm] = useState<GrantFormInput>(EMPTY_GRANT_FORM);
  const [pendingRevoke, setPendingRevoke] = useState(false);
  const board = store.grantBoard;
  const requestedBoard = useRef(false);

  // 抽屉里没有别的入口去读档位；只在还没读过时读一次（失败也不重试，避免自转环）。
  useEffect(() => {
    if (requestedBoard.current || board !== null) return;
    requestedBoard.current = true;
    void store.loadGrantBoard();
  }, [board, store]);

  const skuOptions = useMemo(
    () => buildSkuOptions(board?.skus, t, t('web.admin.grant.skuUnsellable')),
    [board, t],
  );
  const feedback = store.feedback;
  const codeKey = store.grantCode === null ? null : grantCodeKey(store.grantCode);
  const canSubmit = Number.isFinite(userId) && userId > 0;

  const submit = (action: 'grant' | 'upgrade' | 'revoke'): void => {
    void (async () => {
      const run =
        action === 'grant'
          ? store.grantSubscription(form, userId)
          : action === 'upgrade'
            ? store.upgradeGrant(form, userId)
            : store.revokeGrant(form, userId);
      const ok = await run;
      if (ok) {
        setForm(EMPTY_GRANT_FORM);
        setPendingRevoke(false);
        onDone?.();
      }
    })();
  };

  return (
    <div className="ht-settings__admin-detail">
      <Select
        id="admin-grant-sku"
        label={t('web.admin.grant.sku')}
        value={form.sku}
        onChange={(value) => {
          setForm({ ...form, sku: value });
        }}
        options={skuOptions}
        placeholder={t('web.admin.grant.skuPick')}
      />

      <FormField id="admin-grant-days" label={t('web.admin.grant.days')}>
        {(field) => (
          <input
            {...field}
            className="ht-input"
            type="text"
            inputMode="numeric"
            value={form.daysText}
            onChange={(event) => {
              setForm({ ...form, daysText: event.target.value });
            }}
          />
        )}
      </FormField>

      <FormField id="admin-grant-reason" label={t('web.admin.grant.reason')}>
        {(field) => (
          <input
            {...field}
            className="ht-input"
            type="text"
            value={form.reasonText}
            onChange={(event) => {
              setForm({ ...form, reasonText: event.target.value });
            }}
          />
        )}
      </FormField>

      <div className="ht-settings__admin-actions">
        <Button
          type="button"
          tone="primary"
          disabled={!canSubmit || store.pending.grant}
          loading={store.pending.grant}
          onClick={() => {
            submit('grant');
          }}
        >
          {t('web.admin.grant.publish')}
        </Button>
        {withUpgradeRevoke && (
          <>
            <Button
              type="button"
              tone="secondary"
              disabled={!canSubmit || store.pending.upgrade}
              loading={store.pending.upgrade}
              onClick={() => {
                submit('upgrade');
              }}
            >
              {t('web.admin.grant.upgrade')}
            </Button>
            {pendingRevoke ? (
              <>
                <Button
                  type="button"
                  tone="danger"
                  commit
                  disabled={!canSubmit || store.pending.revoke}
                  loading={store.pending.revoke}
                  onClick={() => {
                    submit('revoke');
                  }}
                >
                  {t('web.admin.grant.revokeConfirm')}
                </Button>
                <Button
                  type="button"
                  tone="secondary"
                  onClick={() => {
                    setPendingRevoke(false);
                  }}
                >
                  {t('web.admin.close')}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                tone="ghost"
                disabled={!canSubmit || store.pending.revoke}
                onClick={() => {
                  setPendingRevoke(true);
                }}
              >
                {t('web.admin.grant.revoke')}
              </Button>
            )}
          </>
        )}
      </div>

      {showFeedback && feedback !== null && (
        <InlineFeedback tone={feedback.tone} testID="admin-grant-composer-notice">
          {t(feedback.message as MessageKey) + (codeKey !== null ? ` ${t(codeKey)}` : '')}
        </InlineFeedback>
      )}
    </div>
  );
}
