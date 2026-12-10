/** Website content has a single home; this panel only provides browser entry points. */
import { useEffect, useState } from 'react';
import { ICON_SIZE } from '@heyta/design-system';
import { ArrowUpRight, BookOpen, ScrollText, Send, Tag } from 'lucide-react';
import { useI18n, type MessageKey } from '@heyta/i18n';
import { HEYTA_APP_VERSION, isOfficialHostedInstance } from '@heyta/app-host';
import { APP_VERSION_PATHS } from '@heyta/shared-schema';
import { OPERATOR, operatorFilingLine } from '@heyta/legal';
import { siteLink } from '../../lib/site-url.js';
import { useSyncStore } from '../sync/store.js';
import './help-settings.css';

const ENTRIES = [
  { path: '/docs', label: 'web.about.help.label', icon: BookOpen },
  { path: '/changelog', label: 'web.about.changelog.label', icon: ScrollText },
  { path: '/pricing', label: 'web.about.pricing.label', icon: Tag },
] satisfies readonly { path: string; label: MessageKey; icon: typeof BookOpen }[];

export function HelpPanel({ active = true }: { active?: boolean } = {}): React.JSX.Element {
  const { t } = useI18n();
  const serverUrl = useSyncStore((s) => s.baseUrl);
  const [latestVersion, setLatestVersion] = useState<string | undefined>(undefined);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (!active || serverUrl.trim() === '') return undefined;
    let alive = true;
    const base = serverUrl.replace(/\/+$/, '');
    const params = new URLSearchParams({
      platform: 'web',
      currentVersion: HEYTA_APP_VERSION,
    });
    void fetch(`${base}/api/${APP_VERSION_PATHS.public}?${params.toString()}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { updateAvailable?: boolean; latestVersion?: string } | null) => {
        if (!alive || !data) return;
        if (data.updateAvailable === true && typeof data.latestVersion === 'string') {
          setUpdateAvailable(true);
          setLatestVersion(data.latestVersion);
        } else {
          setUpdateAvailable(false);
          setLatestVersion(HEYTA_APP_VERSION);
        }
      })
      .catch(() => {
        // Offline or unconfigured host: stay quiet and show local version.
      });
    return () => {
      alive = false;
    };
  }, [active, serverUrl]);

  const links = [
    ...ENTRIES.map(({ path, label, icon }) => ({
      testId: `about-link-${path.slice(1)}`,
      href: siteLink(path),
      label,
      icon,
      site: true,
    })),
    {
      testId: 'about-link-feedback',
      href: `mailto:${OPERATOR.contactEmail}?subject=${encodeURIComponent(t('common.feedback.subject'))}`,
      label: 'common.feedback.label',
      icon: Send,
      site: false,
    },
  ] satisfies readonly {
    testId: string;
    href: string;
    label: MessageKey;
    icon: typeof BookOpen;
    site: boolean;
  }[];

  return (
    <div className="ht-settings__help" data-testid="about-panel">
      <div className="ht-settings__help-links" data-testid="about-links">
        {links.map(({ testId, href, label, icon: Icon, site }) => (
          <a
            key={testId}
            className="ht-settings__help-link"
            data-testid={testId}
            href={href}
            {...(site ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            <span className="ht-settings__help-icon"><Icon size={ICON_SIZE.md} aria-hidden="true" /></span>
            <span className="ht-settings__help-copy">
              <span className="ht-type-row-title">{t(label)}</span>
            </span>
            {site ? <ArrowUpRight size={ICON_SIZE.sm} aria-hidden="true" /> : null}
          </a>
        ))}
      </div>

      <section className="ht-settings ht-settings__rows" data-testid="about-version-card">
        <div className="ht-settings__preference-row">
          <h3 className="ht-settings__h3 ht-type-row-title">{t('web.about.version.label')}</h3>
          <span className="ht-settings__tag tabular-nums" data-testid="about-version-value" data-settings-readout="true">
            {`v${HEYTA_APP_VERSION}`}
            {updateAvailable && latestVersion !== undefined
              ? ` · ${t('web.about.version.available', { version: latestVersion })}`
              : latestVersion !== undefined
                ? ` · ${t('web.about.version.upToDate')}`
                : ''}
          </span>
        </div>
      </section>

      {isOfficialHostedInstance(serverUrl) ? (
        <p
          className="ht-settings__help-line ht-type-row-meta"
          data-settings-disclosure="true"
          data-testid="about-operator"
        >
          {operatorFilingLine(OPERATOR)}
        </p>
      ) : null}
    </div>
  );
}
