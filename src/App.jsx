
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { LockKeyhole, ShieldCheck, ShieldAlert } from 'lucide-react';

import { useAuth } from './features/auth/AuthContext';
import AppLayout from './layouts/AppLayout';

const LoginPage = lazy(lazyWithRetry(() => import('./pages/LoginPage.jsx')));
const ResetPasswordPage = lazy(lazyWithRetry(() => import('./pages/ResetPasswordPage.jsx')));
const AccountSecurityPage = lazy(lazyWithRetry(() => import('./pages/AccountSecurityPage.jsx')));
const InvitePage = lazy(lazyWithRetry(() => import('./pages/InvitePage.jsx')));
const OverviewPage = lazy(lazyWithRetry(() => import('./pages/OverviewPage.jsx')));
const PriceIntelligencePage = lazy(lazyWithRetry(() => import('./pages/PriceIntelligencePage.jsx')));
const StationsPage = lazy(lazyWithRetry(() => import('./pages/StationsPage.jsx')));
const TeamPage = lazy(lazyWithRetry(() => import('./pages/TeamPage.jsx')));
const AttendancePage = lazy(lazyWithRetry(() => import('./pages/AttendancePage.jsx')));
const InventoryPage = lazy(lazyWithRetry(() => import('./pages/InventoryPage.jsx')));
const SalesPage = lazy(lazyWithRetry(() => import('./pages/SalesPage.jsx')));
const ControlsPage = lazy(lazyWithRetry(() => import('./pages/ControlsPage.jsx')));
const RecoveryDashboardPage = lazy(lazyWithRetry(() => import('./pages/RecoveryDashboardPage.jsx')));
const CompanySetupPage = lazy(lazyWithRetry(() => import('./pages/CompanySetupPage.jsx')));
const GettingStartedPage = lazy(lazyWithRetry(() => import('./pages/GettingStartedPage.jsx')));
const UserGuidePage = lazy(lazyWithRetry(() => import('./pages/UserGuidePage.jsx')));
const GovernancePage = lazy(lazyWithRetry(() => import('./pages/GovernancePage.jsx')));
const BillingPage = lazy(lazyWithRetry(() => import('./pages/BillingPage.jsx')));
const ReportsPage = lazy(lazyWithRetry(() => import('./pages/ReportsPage.jsx')));
const CompanyTankAccountabilityPage = lazy(lazyWithRetry(() => import('./pages/CompanyTankAccountabilityPage.jsx')));
const BranchDailyOperationsPage = lazy(lazyWithRetry(() => import('./pages/BranchDailyOperationsPage.jsx')));
const PayrollPage = lazy(lazyWithRetry(() => import('./pages/PayrollPage.jsx')));
const AccountabilityPage = lazy(lazyWithRetry(() => import('./pages/AccountabilityPage.jsx')));
const AlertsPage = lazy(lazyWithRetry(() => import('./pages/AlertsPage.jsx')));
const MessagesPage = lazy(lazyWithRetry(() => import('./pages/MessagesPage.jsx')));
const ManagementQueriesPage = lazy(lazyWithRetry(() => import('./pages/ManagementQueriesPage.jsx')));
const AdvancedOperationsPage = lazy(lazyWithRetry(() => import('./pages/AdvancedOperationsPage.jsx')));
const CompanySettingsPage = lazy(lazyWithRetry(() => import('./pages/CompanySettingsPage.jsx')));
const SupportPage = lazy(lazyWithRetry(() => import('./pages/SupportPage.jsx')));
const CreatorDashboardPage = lazy(lazyWithRetry(() => import('./pages/CreatorDashboardPage.jsx')));
const GroupEnterprisePage = lazy(lazyWithRetry(() => import('./pages/GroupEnterprisePage.jsx')));
const GroupEnterpriseAdminPage = lazy(lazyWithRetry(() => import('./pages/GroupEnterpriseAdminPage.jsx')));
import Notice from './components/Notice';
import InstallAppButton from './components/InstallAppButton';

import { apiRequest } from './lib/api';

/**
 * Authentication guard.
 * Protects application routes without granting any additional permissions.
 */
function Protected() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen" role="status">
        Loading secure workspace…
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

/**
 * Creator Administrator guard.
 *
 * This API check runs only when the dedicated /creator route is opened.
 * Company owners, directors, managers and attendants do not need
 * Creator Administrator access to use their ordinary dashboards.
 *
 * Backend authorization remains mandatory.
 */
function CreatorProtected({ children }) {
  const { session, loading: authLoading } = useAuth();

  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let alive = true;

    if (authLoading) {
      return () => {
        alive = false;
      };
    }

    if (!session?.access_token) {
      setStatus('unauthenticated');

      return () => {
        alive = false;
      };
    }

    setStatus('checking');

    apiRequest('/creator/access', {
      token: session.access_token,
    })
      .then((result) => {
        if (!alive) return;

        // Support either the unwrapped API response or { data: {...} }.
        const access = result?.data ?? result;

        setStatus(
          access?.isCreatorAdmin === true
            ? 'authorized'
            : 'denied'
        );
      })
      .catch(() => {
        if (alive) {
          // A 403, unavailable endpoint, or failed access check must
          // never grant access to the creator dashboard.
          setStatus('denied');
        }
      });

    return () => {
      alive = false;
    };
  }, [session?.access_token, authLoading]);

  if (authLoading || status === 'checking') {
    return (
      <div className="loading-screen" role="status">
        Verifying Creator Administrator access…
      </div>
    );
  }

  if (!session || status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  if (status !== 'authorized') {
    return (
      <main className="page-content">
        <section
          className="upgrade-modal"
          role="alert"
          aria-labelledby="creator-access-denied-title"
        >
          <span className="upgrade-icon">
            <ShieldAlert size={24} />
          </span>

          <h1 id="creator-access-denied-title">
            Creator Administrator access required
          </h1>

          <p>
            This area is reserved for authorized HySmart Station
            platform administrators. Your company account can continue
            using its normal company workspace.
          </p>

          <button
            type="button"
            className="btn btn-primary btn-wide"
            onClick={() => {
              window.location.assign('/');
            }}
          >
            Return to company workspace
          </button>
        </section>
      </main>
    );
  }

  return children || <CreatorDashboardPage />;
}

function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p>The page you requested does not exist.</p>
      <a href="/">Return to overview</a>
    </main>
  );
}

export default function App() {
  const { configured, session, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isCreatorRoute = location.pathname === '/creator' || location.pathname.startsWith('/creator/');
  const isGroupEnterpriseRoute = location.pathname === '/group-enterprise' || location.pathname.startsWith('/group-enterprise/');

  const [trialExpired, setTrialExpired] = useState(false);

  // Retain the existing trial-expiry event handling.
  useEffect(() => {
    const onExpired = () => setTrialExpired(true);

    window.addEventListener('hysmart:trial-expired', onExpired);

    return () => {
      window.removeEventListener('hysmart:trial-expired', onExpired);
    };
  }, []);

  // Retain the existing server-side trial status check.
  useEffect(() => {
    if (!session?.access_token) {
      setTrialExpired(false);
      return undefined;
    }

    let alive = true;

    apiRequest('/me', {
      token: session.access_token,
    })
      .then((profile) => {
        if (alive && profile?.access?.trialExpired) {
          setTrialExpired(true);
        }
      })
      .catch(() => {
        // A temporary profile request failure must not lock the user out.
      });

    return () => {
      alive = false;
    };
  }, [session?.access_token]);

  function goToBilling() {
    setTrialExpired(false);
    navigate('/billing');
  }

  async function exitWorkspace() {
    setTrialExpired(false);

    try {
      await signOut();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  return (
    <>
      <InstallAppButton />

      {!configured && (
        <div className="config-banner">
          <Notice type="error">
            Supabase configuration missing. Authentication and protected
            data requests are disabled until environment variables are set.
          </Notice>
        </div>
      )}

      <Suspense
        fallback={(
          <div className="loading-screen" role="status" aria-live="polite">
            Loading workspace…
          </div>
        )}
      >
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/invite" element={<InvitePage />} />

        {/* Authenticated routes */}
        <Route element={<Protected />}>
          <Route path="/setup" element={<CompanySetupPage />} />
          <Route path="/getting-started" element={<GettingStartedPage />} />
          <Route path="/billing" element={<BillingPage />} />

          {/* Dedicated platform administrator route */}
          <Route
            path="/creator"
            element={<CreatorProtected />}
          />
          <Route path="/creator/group-enterprise" element={<CreatorProtected><GroupEnterpriseAdminPage /></CreatorProtected>} />

          {/* Normal company operational workspace */}
          <Route path="/" element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="group-enterprise" element={<GroupEnterprisePage />} />
            <Route path="stations" element={<StationsPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="tank-accountability" element={<CompanyTankAccountabilityPage />} />
            <Route
              path="advanced-operations"
              element={<AdvancedOperationsPage />}
            />
            <Route path="sales" element={<SalesPage />} />
            <Route path="controls" element={<ControlsPage />} />
            <Route path="recovery" element={<RecoveryDashboardPage />} />
            <Route path="governance" element={<GovernancePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="price-intelligence" element={<PriceIntelligencePage />} />
            <Route path="daily-operations" element={<BranchDailyOperationsPage />} />
            <Route path="payroll" element={<PayrollPage />} />
            <Route
              path="accountability"
              element={<AccountabilityPage />}
            />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="management-queries" element={<ManagementQueriesPage />} />
            <Route
              path="company-settings"
              element={<CompanySettingsPage />}
            />
            <Route path="support" element={<SupportPage />} />
            <Route
              path="account-security"
              element={<AccountSecurityPage />}
            />

            <Route path="user-guide" element={<UserGuidePage />} />
            <Route
              path="user-guide/attendant"
              element={<UserGuidePage />}
            />
            <Route
              path="user-guide/manager"
              element={<UserGuidePage />}
            />
            <Route
              path="user-guide/owner"
              element={<UserGuidePage />}
            />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>

      {trialExpired && !isCreatorRoute && !isGroupEnterpriseRoute && (
        <div className="modal-backdrop trial-lock-backdrop">
          <section
            className="upgrade-modal trial-lock-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="trial-lock-title"
          >
            <span className="upgrade-icon">
              <LockKeyhole size={24} />
            </span>

            <span className="eyebrow">
              WORKSPACE ACCESS PAUSED
            </span>

            <h2 id="trial-lock-title">
              Your free trial has ended
            </h2>

            <p>
              Your operational workspace is locked until the company
              owner activates a paid plan. Your existing records are
              preserved. Upgrade to restore access to station operations.
            </p>

            <div className="billing-footnote">
              <ShieldCheck size={17} />
              <span>
                Starter: ₦30,000/month for one branch. Multi-Branch:
                ₦120,000/month for up to five branches.
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={goToBilling}
            >
              View plans and restore access
            </button>

            <button
              type="button"
              className="text-btn"
              onClick={exitWorkspace}
            >
              Sign out
            </button>
          </section>
        </div>
      )}
    </>
  );
}
