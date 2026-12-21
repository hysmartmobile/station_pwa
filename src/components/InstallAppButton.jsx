import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export default function InstallAppButton() {
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [installPlatform, setInstallPlatform] = useState('');

  useEffect(() => {
    const ua = window.navigator.userAgent || '';
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);

    setInstallPlatform(ios ? 'ios' : android ? 'android' : '');

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };

    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setShowInstallHelp(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    if (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    ) {
      setInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || (!installEvent && !installPlatform)) return null;

  async function install() {
    if (!installEvent) {
      setShowInstallHelp((value) => !value);
      return;
    }

    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;

      if (choice?.outcome === 'accepted') {
        setInstalled(true);
      }
    } catch (error) {
      console.warn('HySmart installation prompt was not completed:', error);
    } finally {
      setInstallEvent(null);
    }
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

          <strong>Add HySmart to your Home Screen</strong>

          {installPlatform === 'ios' ? (
            <p>
              In Safari, tap <b>Share</b>, choose <b>Add to Home Screen</b>,
              then confirm.
            </p>
          ) : (
            <p>
              Open your browser menu (usually <b>⋮</b>), choose <b>Install app</b>
              or <b>Add to Home screen</b>, then follow the confirmation steps.
              Menu options vary by browser.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
