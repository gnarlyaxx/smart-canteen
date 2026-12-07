import { useEffect, useState } from 'react';
import { HttpInspectorBar } from './components/HttpInspectorBar';
import { ApiLabPage } from './pages/ApiLabPage';
import { CanteenPosPage } from './pages/CanteenPosPage';
import { ChangelogPage } from './pages/ChangelogPage';
import { OrdersPage } from './pages/OrdersPage';
import { StallsPage } from './pages/StallsPage';

type RoutePath = '/' | '/stalls' | '/orders' | '/api-lab' | '/changelog';

const NAV_ITEMS: Array<{ path: RoutePath; label: string }> = [
  { path: '/', label: 'Kasir & Menu' },
  { path: '/stalls', label: 'Stan Kantin' },
  { path: '/orders', label: 'Antrean Dapur' },
  { path: '/api-lab', label: 'Lab Uji API' },
  { path: '/changelog', label: 'Changelog' },
];

function resolveRoute(pathname: string): RoutePath {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const match = NAV_ITEMS.find((nav) => nav.path === normalized);
  return match ? match.path : '/';
}

export function App() {
  const [route, setRoute] = useState<RoutePath>(() =>
    resolveRoute(window.location.pathname),
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(nextRoute: RoutePath) {
    if (nextRoute === route) return;
    window.history.pushState({}, '', nextRoute);
    setRoute(nextRoute);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-block">
            <span className="brand-mark" aria-hidden="true">
              SC
            </span>
            <div>
              <h1>Smart Canteen</h1>
              <span className="brand-sub mono">REST API v1 · Kantin Kampus</span>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Navigasi utama">
            {NAV_ITEMS.map((nav) => (
              <a
                key={nav.path}
                href={nav.path}
                className={`nav-link ${route === nav.path ? 'nav-link-active' : ''}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(nav.path);
                }}
              >
                {nav.label}
              </a>
            ))}
          </nav>

          <a
            href="http://localhost:3000/api/docs"
            target="_blank"
            rel="noreferrer"
            className="swagger-link mono"
          >
            Swagger /api/docs ↗
          </a>
        </div>
      </header>

      <main className="main-container">
        {route === '/' && <CanteenPosPage />}
        {route === '/stalls' && <StallsPage />}
        {route === '/orders' && <OrdersPage />}
        {route === '/api-lab' && <ApiLabPage />}
        {route === '/changelog' && <ChangelogPage />}
      </main>

      <HttpInspectorBar />
    </div>
  );
}
