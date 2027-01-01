import { useEffect, useRef, useState } from 'react';
import { fmtDate, fmtTime } from './lib/format';
import { setView, useViewStore } from './view';
import { AllocationPage } from './pages/Allocation';
import { Dashboard, ExampleNote } from './pages/Dashboard';
import { HistoryPage } from './pages/History';
import { SettingsPage } from './pages/Settings';

const NAV = [
  { href: '#/', label: 'Holdings', key: '' },
  { href: '#/allocation', label: 'Allocation', key: 'allocation' },
  { href: '#/history', label: 'History', key: 'history' },
  { href: '#/settings', label: 'Settings', key: 'settings' },
];

function useRoute(): string[] {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export default function App() {
  const { data, dispatch, notice, notify, view, isPortfolio } = useViewStore();
  const route = useRoute();
  const page = NAV.some((n) => n.key === route[0]) ? route[0] : '';
  const [menuOpen, setMenuOpen] = useState(false);

  const firstRender = useRef(true);
  useEffect(() => {
    // A message belongs to the page it appeared on.
    if (!firstRender.current) notify(null);
    firstRender.current = false;
    setMenuOpen(false);
    window.scrollTo(0, 0);
    const label = NAV.find((n) => n.key === page)!.label;
    document.title = `${label} | SP Net Worth Tracker`;
  }, [page, notify]);

  const snapshotLabel = isPortfolio ? 'Take portfolio snapshot' : 'Take snapshot';

  const takeSnapshot = () => {
    if (data.holdings.length === 0) {
      notify({ text: isPortfolio ? 'Put a holding in your portfolio before taking a portfolio snapshot.' : 'Add a holding before taking a snapshot.' });
      return;
    }
    const now = new Date();
    dispatch({ type: 'takeSnapshot', scope: view });
    notify({ text: `${isPortfolio ? 'Portfolio snapshot' : 'Snapshot'} saved on ${fmtDate(now)} at ${fmtTime(now)}.`, link: { href: '#/history', label: 'View in History' } });
  };

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="container header-row">
          <a className="wordmark" href="#/">SP Net Worth Tracker</a>
          <nav className={`site-nav${menuOpen ? ' is-open' : ''}`} id="site-nav" aria-label="Main">
            {NAV.map((item) => (
              <a key={item.key} href={item.href} aria-current={item.key === page ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
                {item.label}
              </a>
            ))}
          </nav>
          <button className="btn btn-primary header-snapshot" type="button" onClick={takeSnapshot}>{snapshotLabel}</button>
          <button className="btn btn-secondary menu-button" type="button" aria-expanded={menuOpen} aria-controls="site-nav" onClick={() => setMenuOpen((o) => !o)}>
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </header>

      <div className="container" role="status" aria-live="polite">
        {notice && (
          <p className="notice">
            <span>
              {notice.text}{' '}
              {notice.link && <a className="link" href={notice.link.href} onClick={() => notify(null)}>{notice.link.label}</a>}
            </span>
            <button type="button" className="link" onClick={() => notify(null)}>Dismiss</button>
          </p>
        )}
      </div>

      <main className="container" id="main" tabIndex={-1}>
        <ExampleNote />
        {page !== 'settings' && (
          <div className="view-switch segmented" role="group" aria-label="View">
            <button type="button" aria-pressed={!isPortfolio} onClick={() => setView('netWorth')}>Net worth</button>
            <button type="button" aria-pressed={isPortfolio} onClick={() => setView('portfolio')}>Portfolio</button>
          </div>
        )}
        {/* Keyed by view, so open forms and filters never carry over from one to the other. */}
        {page === '' && <Dashboard key={view} onSnapshot={takeSnapshot} />}
        {page === 'allocation' && <AllocationPage key={view} />}
        {page === 'history' && <HistoryPage key={view} holdingId={route[1] ?? null} />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </>
  );
}
