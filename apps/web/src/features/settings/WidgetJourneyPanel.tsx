import { ICON_SIZE } from '@heyta/design-system';
/** The installed shell's actual widget bridge determines native instructions.
 * Browser/PWA installation remains a separate path; capability never means
 * the user has already added a widget in the operating system gallery. */

import { useEffect, useState } from 'react';

import { useI18n } from '@heyta/i18n';
import { MonitorCheck } from 'lucide-react';

import {
  installSteps,
  nativeWidgetSteps,
  isNativeShellHost,
  isRunningStandalone,
  resolveWidgetJourneyHost,
  SHELL_MESSAGE_HANDLER_NAMES,
} from '../../pwa/widget-install.js';
import { nativeWidgetBridge } from '../../lib/native-widgets.js';
import { SettingsInfoTip } from './SettingsInfoTip.js';

/** 取当前平台名。⚠️ `userAgentData` 在部分浏览器没有，回落到 `platform`。 */
function currentPlatformName(): string {
  const uaData = (navigator as { userAgentData?: { platform?: string } }).userAgentData;
  return uaData?.platform ?? navigator.platform ?? '';
}

/**
 * 读壳注入到页面里的身份信号。
 *
 * 不读 `resolveStorageBackend()`：那是存储层的分流结果，而存储宿主有一条
 * `HEYTA_SHELL_STORAGE=0` 逃生门 —— 门一关，原生窗口就会被当成浏览器。
 */
function shellHostSignals() {
  const w = window as Window & {
    chrome?: { webview?: unknown };
    webkit?: { messageHandlers?: Record<string, unknown> };
    __heytaHostStoragePort?: unknown;
  };
  return {
    storagePort: w.__heytaHostStoragePort !== undefined,
    webview2Host: w.chrome?.webview !== undefined,
    shellMessageHandlers: SHELL_MESSAGE_HANDLER_NAMES.filter(
      (name) => w.webkit?.messageHandlers?.[name] !== undefined,
    ),
  };
}

export function WidgetJourneyPanel(): React.JSX.Element {
  const { t } = useI18n();
  const [standalone, setStandalone] = useState(false);
  // 原生壳通过真实端口注入能力；不要用 UA 把原生窗口当成浏览器标签页。
  const nativeShell = isNativeShellHost(shellHostSignals());

  useEffect(() => {
    // ⚠️ 放进 effect 而不是渲染期：`matchMedia` 在 SSR / 无 DOM 环境下不存在，
    //    渲染期调用会在导入时就炸（而 `isRunningStandalone` 内部已兜住抛异常）。
    setStandalone(isRunningStandalone((q) => window.matchMedia(q).matches));
  }, []);

  const hostState = resolveWidgetJourneyHost(currentPlatformName(), standalone, nativeShell, nativeWidgetBridge() !== undefined);
  const nativeAvailable = hostState.provider === 'native';
  const steps = nativeAvailable ? nativeWidgetSteps(hostState.platform) : installSteps(hostState.platform);
  // Installation and native widget capability are independent facts.
  const showInstall = hostState.showInstallGuide;
  const statusKey =
    hostState.host === 'native-shell'
      ? 'web.widgetJourney.status.native'
      : hostState.host === 'windows-pwa' || hostState.host === 'standalone'
        ? 'web.widgetJourney.status.standalone'
        : 'web.widgetJourney.status.browser';
  const noteKey =
    nativeAvailable
      ? 'web.widgetJourney.note.nativeAvailable'
      : hostState.host === 'native-shell'
      ? 'web.widgetJourney.note.nativeShell'
      : hostState.provider !== 'none'
        ? 'web.widgetJourney.note.widgetSource'
        : 'web.widgetJourney.note.unsupportedPlatform';

  const guideText = (
    <>
      {t(noteKey)}
      {(showInstall || nativeAvailable) && steps.length > 0 ? (
        <>
          {' '}
          {steps.map((key, index) => `${index + 1}. ${t(key)}`).join(' ')}
        </>
      ) : null}
    </>
  );

  return (
    <section className="ht-settings" data-testid="widget-journey-panel">
      <div className="ht-settings__preference-row">
        <div className="ht-settings__row-label">
          <h2 className="ht-settings__title ht-type-section-title">
            {t('web.widgetJourney.sectionTitle')}
          </h2>
          <SettingsInfoTip
            testId="tip-widget-journey"
            label={t('web.widgetJourney.sectionTitle')}
            text={guideText}
          />
        </div>
        <span
          className="ht-settings__tag"
          data-testid="widget-journey-status"
          data-settings-readout="true"
        >
          <MonitorCheck aria-hidden="true" size={ICON_SIZE.xs} />
          {t(statusKey)}
        </span>
      </div>
    </section>
  );
}
