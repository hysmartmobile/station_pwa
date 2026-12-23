import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

function detectPlatform() {
  const ua = window.navigator.userAgent || '';
  const platform = window.navigator.platform || '';

  const ios =
    /iPad|iPhone|iPod/i.test(ua) ||
    (platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  if (ios) return 'ios';
  if (/Android/i.test(ua)) return 'android';

  if (/Macintosh|Mac OS X/i.test(ua) || /^Mac/i.test(platform)) {
    return 'mac';
  }

  if (/Windows/i.test(ua) || /^Win/i.test(platform)) return 'windows';
  if (/Linux|CrOS/i.test(ua) || /^Linux/i.test(platform)) return 'desktop';

  return 'desktop';
}

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export default function InstallAppButton() {
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [installPlatform, setInstallPlatform] = useState('desktop');

  useEffect(() => {
    setInstallPlatform(detectPlatform());
    setInstalled(isStandalone());

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };

    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setShowInstallHelp(false);
    };

    const displayMode = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayModeChange = () => {
      if (isStandalone()) onInstalled();
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    displayMode?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      displayMode?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  if (installed) return null;

  async function install() {
    if (!installEvent) {
      setShowInstallHelp((value) => !value);
      return;
    }

    const promptEvent = installEvent;
    setInstallEvent(null);

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;

      if (choice?.outcome === 'accepted') {
        setInstalled(true);
        setShowInstallHelp(false);
      }
    } catch (error) {
      console.warn('HySmart installation prompt was not completed:', error);
      setShowInstallHelp(true);
    }
  }

  function renderInstructions() {
    if (installPlatform === 'ios') {
      return (
        <p>
          Open HySmart Station in <b>Safari</b>. Tap <b>Share</b>, choose{' '}
          <b>Add to Home Screen</b>, then confirm.
        </p>
      );
    }

    if (installPlatform === 'android') {
      return (
        <p>
          In Chrome or a supported browser, open the <b>⋮</b> menu and choose{' '}
          <b>Install app</b> or <b>Add to Home screen</b>. Follow the
          confirmation steps.
        </p>
      );
    }

    if (installPlatform === 'mac') {
      return (
        <p>
          In Chrome or Edge, open the browser menu and choose <b>Install
          HySmart Station</b>. In supported versions of Safari, use{' '}
          <b>File → Add to Dock</b>.
        </p>
      );
    }

    return (
      <p>
        In Chrome or Edge, open the browser menu and choose <b>Install
        HySmart Station</b> or <b>Install app</b>. If the option is not
        available, update your browser and reload this page.
      </p>
    );
  }

  return (
    <div className="pwa-install-wrap">
      <button
        type="button"
        className="pwa-install-button"
        onClick={install}
        aria-label="Install HySmart Station app"
        aria-expanded={showInstallHelp}
        aria-controls="hysmart-install-help"
      >
        <Download size={17} /> Install app
      </button>

      {showInstallHelp && (
        <div id="hysmart-install-help" className="pwa-install-help" role="status">
          <button
            type="button"
            className="pwa-help-close"
            onClick={() => setShowInstallHelp(false)}
            aria-label="Close install instructions"
          >
            <X size={15} />
          </button>

          <strong>Install HySmart Station</strong>
          {renderInstructions()}
        </div>
      )}
    </div>
  );
}
