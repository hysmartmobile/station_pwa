import React from 'react';

/**
 * Last-resort visible recovery for render errors and failed lazy chunks.
 * This boundary intentionally does not clear authentication or local queues.
 */
export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.reload = this.reload.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('HySmart application rendering failed:', error, info);
    try {
      window.dispatchEvent(new CustomEvent('hysmart:app-render-error', {
        detail: { message: String(error?.message || 'Application rendering error') },
      }));
    } catch {
      // Diagnostics must never cause a second rendering failure.
    }
  }

  reload() {
    window.location.reload();
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="app-recovery-screen" role="alert" aria-live="assertive">
        <section className="app-recovery-card">
          <div className="app-recovery-mark" aria-hidden="true">!</div>
          <p className="eyebrow">WORKSPACE RECOVERY</p>
          <h1>HySmart Station could not finish loading this screen.</h1>
          <p>
            Your saved account and queued offline records have not been cleared.
            Check your connection, then retry. If the connection is still weak,
            the app will show this recovery screen instead of remaining blank.
          </p>
          <div className="app-recovery-actions">
            <button type="button" className="btn btn-primary" onClick={this.reload}>
              Retry loading
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => window.location.assign('/')}>
              Return to workspace
            </button>
          </div>
          <small>Reference: APP-RENDER-RECOVERY</small>
        </section>
      </main>
    );
  }
}
