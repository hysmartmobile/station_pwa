
import {
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  Activity,
  Building2,
  Users,
  ClipboardCheck,
  Fuel,
  Receipt,
  LogOut,
  Menu,
  X,
  Scale,
  ShieldCheck,
  Moon,
  Sun,
  FileSpreadsheet,
  BellRing,
  Check,
  MessageSquare,
  Banknote,
  ArrowLeftRight,
  Cable,
  LifeBuoy,
  KeyRound,
  BookOpen,
  Crown,
  TrendingUp,
  Network,
  MoreHorizontal,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { listMeterReadings } from '../lib/offlineQueue';
import Brand from '../components/Brand';
import SmartCoach from '../components/SmartCoach';
import { useAuth } from '../features/auth/AuthContext';

const links = [
  ['/', 'Overview', Activity],
  ['/stations', 'Stations & branches', Building2],
  ['/team', 'People & invites', Users],
  ['/attendance', 'Attendance', ClipboardCheck],
  ['/inventory', 'Fuel inventory', Fuel],
  ['/tank-accountability', 'Tank accountability', Scale],
  ['/advanced-operations', 'POS & integrations', Cable],
  ['/sales', 'Sales & reconciliation', Receipt],
  ['/controls', 'Tank & cash controls', Scale],
  ['/recovery', 'Operational recovery', Activity],
  ['/governance', 'Audit & disputes', ShieldCheck],
  ['/reports', 'Financial reports', FileSpreadsheet],
  ['/price-intelligence', 'Price intelligence', TrendingUp],
  ['/daily-operations', 'Daily branch operations', Fuel],
  ['/payroll', 'Payroll & branch expenses', Banknote],
  ['/accountability', 'Money handovers', ArrowLeftRight],
  ['/alerts', 'Operational alerts', BellRing],
  ['/messages', 'Staff messages', MessageSquare],
  ['/management-queries', 'Management Queries', ShieldCheck],
  ['/company-settings', 'Company settings', Building2],
  ['/group-enterprise', 'Group Enterprise', Network],
  ['/support', 'Support & FAQs', LifeBuoy],
  ['/account-security', 'Account security', KeyRound],
];

const managerRoutes = new Set([
  '/',
  '/stations',
  '/team',
  '/attendance',
  '/inventory',
  '/price-intelligence',
  '/advanced-operations',
  '/sales',
  '/controls',
  '/recovery',
  '/daily-operations',
  '/governance',
  '/payroll',
  '/accountability',
  '/alerts',
  '/messages',
  '/management-queries',
  '/support',
  '/account-security',
]);

const ownerOnlyRoutes = new Set(['/tank-accountability']);

const ownerPrimaryRoutes = new Set([
  '/', '/stations', '/team', '/inventory', '/tank-accountability', '/sales', '/controls',
  '/governance', '/reports', '/alerts', '/payroll',
]);

const attendantRoutes = new Set([
  '/',
  '/attendance',
  '/accountability',
  '/support',
  '/account-security',
]);

const generalRoutes = new Set([
  '/',
  '/stations',
  '/support',
  '/account-security',
]);

// Prefetch a page chunk when a user points to or focuses its navigation item.
// This keeps initial startup small while making the next screen feel immediate.
const routePreloaders = {
  '/': () => import('../pages/OverviewPage.jsx'),
  '/stations': () => import('../pages/StationsPage.jsx'),
  '/team': () => import('../pages/TeamPage.jsx'),
  '/attendance': () => import('../pages/AttendancePage.jsx'),
  '/inventory': () => import('../pages/InventoryPage.jsx'),
  '/advanced-operations': () => import('../pages/AdvancedOperationsPage.jsx'),
  '/sales': () => import('../pages/SalesPage.jsx'),
  '/controls': () => import('../pages/ControlsPage.jsx'),
  '/recovery': () => import('../pages/RecoveryDashboardPage.jsx'),
  '/governance': () => import('../pages/GovernancePage.jsx'),
  '/reports': () => import('../pages/ReportsPage.jsx'),
  '/price-intelligence': () => import('../pages/PriceIntelligencePage.jsx'),
  '/daily-operations': () => import('../pages/BranchDailyOperationsPage.jsx'),
  '/payroll': () => import('../pages/PayrollPage.jsx'),
  '/accountability': () => import('../pages/AccountabilityPage.jsx'),
  '/alerts': () => import('../pages/AlertsPage.jsx'),
  '/messages': () => import('../pages/MessagesPage.jsx'),
  '/management-queries': () => import('../pages/ManagementQueriesPage.jsx'),
  '/company-settings': () => import('../pages/CompanySettingsPage.jsx'),
  '/group-enterprise': () => import('../pages/GroupEnterprisePage.jsx'),
  '/support': () => import('../pages/SupportPage.jsx'),
  '/account-security': () => import('../pages/AccountSecurityPage.jsx'),
};

function preloadRoute(path) {
  const preload = routePreloaders[path];
  if (preload) preload().catch(() => {});
}

function readTheme() {
  try {
    return localStorage.getItem('hysmart-theme') === 'dark'
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

function isCreatorPath(pathname) {
  return (
    pathname === '/creator' ||
    pathname.startsWith('/creator/')
  );
}

export default function AppLayout() {
  const { user, session, signOut } = useAuth();
  const location = useLocation();
  const nav = useNavigate();

  const [open, setOpen] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [offlineQueueSummary, setOfflineQueueSummary] = useState({ pending: 0, needsReview: 0, unavailable: false });
  const [theme, setTheme] = useState(readTheme);
  const [workspace, setWorkspace] = useState(null);
  const billingSnapshotRef = useRef(null);
  const [groupMember, setGroupMember] = useState(false);

  const [isCreatorAdmin, setIsCreatorAdmin] = useState(false);
  const [creatorAccessChecked, setCreatorAccessChecked] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState('');

  const [directMessageEmailEnabled, setDirectMessageEmailEnabled] =
    useState(false);
  const [savingEmailPreference, setSavingEmailPreference] = useState(false);
  const [emailPreferenceNotice, setEmailPreferenceNotice] = useState('');

  const creatorRoute = isCreatorPath(location.pathname);
  const isCompanyLeader = (workspace?.companies || []).some((membership) =>
    membership.status === 'active' && ['COMPANY_OWNER', 'COMPANY_DIRECTOR', 'COMPANY_ADMIN'].includes(String(membership.role || '').toUpperCase()),
  );
  const activeCompanyMembership = (workspace?.companies || []).find((membership) =>
    membership.status === 'active' && ['COMPANY_OWNER', 'COMPANY_DIRECTOR', 'COMPANY_ADMIN'].includes(String(membership.role || '').toUpperCase()),
  );
  const activeStationMembership = (workspace?.stationMemberships || []).find(membership =>
    membership.status === 'active' && ['STATION_MANAGER', 'ATTENDANT'].includes(String(membership.role || '').toUpperCase())
  );
  const workspaceRoleLabel = activeCompanyMembership
    ? (String(activeCompanyMembership.role).toUpperCase() === 'COMPANY_DIRECTOR' ? 'Company Director'
      : String(activeCompanyMembership.role).toUpperCase() === 'COMPANY_ADMIN' ? 'Company Owner / Admin' : 'Company Owner')
    : String(activeStationMembership?.role || '').toUpperCase() === 'STATION_MANAGER' ? 'Branch Manager'
      : String(activeStationMembership?.role || '').toUpperCase() === 'ATTENDANT' ? 'Attendant' : 'Workspace user';

  useEffect(() => {
    const onOnline = () => setNetworkOnline(true);
    const onOffline = () => setNetworkOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Show device-local meter-reading queue status throughout the workspace.
  // This is visibility only: synchronization remains in Sales & Reconciliation,
  // where the existing endpoint allow-list and server validation are enforced.
  useEffect(() => {
    const userId = user?.id;
    let alive = true;
    if (!userId) {
      setOfflineQueueSummary({ pending: 0, needsReview: 0, unavailable: false });
      return undefined;
    }
    const refreshQueueSummary = async () => {
      try {
        const records = await listMeterReadings(userId);
        if (!alive) return;
        setOfflineQueueSummary({
          pending: records.filter((item) => !['blocked', 'failed'].includes(item.state)).length,
          needsReview: records.filter((item) => ['blocked', 'failed'].includes(item.state)).length,
          unavailable: false,
        });
      } catch {
        if (alive) setOfflineQueueSummary((current) => ({ ...current, unavailable: true }));
      }
    };
    refreshQueueSummary();
    const timer = window.setInterval(refreshQueueSummary, 15000);
    window.addEventListener('online', refreshQueueSummary);
    window.addEventListener('offline', refreshQueueSummary);
    window.addEventListener('hysmart:offline-queue-updated', refreshQueueSummary);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('online', refreshQueueSummary);
      window.removeEventListener('offline', refreshQueueSummary);
      window.removeEventListener('hysmart:offline-queue-updated', refreshQueueSummary);
    };
  }, [user?.id]);

  // Load the signed-in user's company and branch workspace.
  useEffect(() => {
    if (!session?.access_token) {
      setWorkspace(null);
      return;
    }

    let alive = true;

    apiRequest('/me', { token: session.access_token })
      .then((data) => {
        if (!alive) return;

        setWorkspace(data);

        const currency =
          data?.companies?.[0]?.companies?.currency ||
          data?.stations?.[0]?.company_currency ||
          'NGN';

        try {
          localStorage.setItem('hysmart-company-currency', currency);
        } catch {
          // Storage may be unavailable; workspace remains usable.
        }
      })
      .catch(() => {
        if (alive) setWorkspace(null);
      });

    return () => {
      alive = false;
    };
  }, [session]);

  // Platform-wide subscription/payment synchronisation. The server's billing status
  // is the source of truth for Starter, Multi-Branch, Enterprise and Group Enterprise.
  // Polling catches Paystack webhook confirmation and Platform Admin bank-transfer
  // approval even when the customer dashboard has remained open in another tab/device.
  useEffect(() => {
    const token = session?.access_token;
    if (!token) {
      billingSnapshotRef.current = null;
      return undefined;
    }

    billingSnapshotRef.current = null;
    let alive = true;
    let checking = false;
    const syncBillingState = async () => {
      if (!alive || checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const status = await apiRequest('/billing/status', { token });
        if (!alive) return;
        // Include commercial ledgers as well as the active entitlement. This catches
        // verified Enterprise and Group Enterprise payments even before a separate
        // licence-activation step changes the subscription entitlement.
        const [enterpriseLedger, groupLedger] = await Promise.all([
          isCompanyLeader ? apiRequest('/billing/enterprise', { token }).catch(() => null) : Promise.resolve(null),
          groupMember ? apiRequest('/group-enterprise/requests', { token }).catch(() => null) : Promise.resolve(null),
        ]);
        if (!alive) return;
        const snapshot = JSON.stringify({ status: status ?? null, enterpriseLedger, groupLedger });
        const previous = billingSnapshotRef.current;
        billingSnapshotRef.current = snapshot;

        // Refresh the company/branch workspace on first sync and whenever any
        // authoritative subscription, entitlement, capacity or payment state changes.
        if (previous !== null && snapshot !== previous) {
          const freshWorkspace = await apiRequest('/me', { token });
          if (!alive) return;
          setWorkspace(freshWorkspace);
          const currency = freshWorkspace?.companies?.[0]?.companies?.currency ||
            freshWorkspace?.stations?.[0]?.company_currency || 'NGN';
          try { localStorage.setItem('hysmart-company-currency', currency); } catch {}
          if (previous !== null) {
            window.dispatchEvent(new CustomEvent('hysmart:billing-updated', {
              detail: { status, checkedAt: new Date().toISOString() },
            }));
          }
        }
      } catch {
        // Keep the last known-good workspace. The next foreground poll retries.
      } finally {
        checking = false;
      }
    };

    syncBillingState();
    // Preserve automatic payment detection while spreading traffic across users.
    const timer = window.setInterval(syncBillingState, 30000 + Math.floor(Math.random() * 15000));
    const onFocus = () => syncBillingState();
    const onVisibility = () => { if (document.visibilityState === 'visible') syncBillingState(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session?.access_token, isCompanyLeader, groupMember]);

  // Group Enterprise is an additive workspace. It does not change company or station roles.
  useEffect(() => {
    if (!session?.access_token) { setGroupMember(false); return undefined; }
    let alive = true;
    apiRequest('/group-enterprise/me', { token: session.access_token })
      .then((data) => { if (alive) setGroupMember((data.groups || []).some(g => g.status === 'active')); })
      .catch(() => { if (alive) setGroupMember(false); });
    return () => { alive = false; };
  }, [session?.access_token]);

  // IMPORTANT:
  // Only check App Creator Administrator access when a user visits
  // the dedicated /creator area. Ordinary company users no longer
  // receive an unnecessary GET /api/creator/access request.
  //
  // The backend remains responsible for enforcing authorization.
  useEffect(() => {
    let alive = true;

    if (!session?.access_token || !creatorRoute) {
      setIsCreatorAdmin(false);
      setCreatorAccessChecked(false);
      return () => {
        alive = false;
      };
    }

    setIsCreatorAdmin(false);
    setCreatorAccessChecked(false);

    apiRequest('/creator/access', {
      token: session.access_token,
    })
      .then((data) => {
        if (!alive) return;

        setIsCreatorAdmin(data?.isCreatorAdmin === true);
        setCreatorAccessChecked(true);
      })
      .catch(() => {
        if (!alive) return;

        setIsCreatorAdmin(false);
        setCreatorAccessChecked(true);
      });

    return () => {
      alive = false;
    };
  }, [session, creatorRoute]);

  // Keep currency in sync with changes elsewhere in the application.
  useEffect(() => {
    if (!session?.access_token) return undefined;

    let alive = true;

    const refreshCurrency = () => {
      apiRequest('/me', { token: session.access_token })
        .then((data) => {
          if (!alive) return;

          setWorkspace(data);

          const currency =
            data?.companies?.[0]?.companies?.currency ||
            data?.stations?.[0]?.company_currency ||
            'NGN';

          try {
            localStorage.setItem('hysmart-company-currency', currency);
          } catch {
            // Do not interrupt the application if storage is unavailable.
          }
        })
        .catch(() => {
          // Preserve the current workspace if a refresh fails.
        });
    };

    window.addEventListener('hysmart:currency-updated', refreshCurrency);

    return () => {
      alive = false;
      window.removeEventListener(
        'hysmart:currency-updated',
        refreshCurrency
      );
    };
  }, [session]);

  // Load the user's optional direct-message email preference.
  useEffect(() => {
    if (!session?.access_token) {
      setDirectMessageEmailEnabled(false);
      return undefined;
    }

    let alive = true;

    apiRequest('/notifications/direct-message-email-preference', {
      token: session.access_token,
    })
      .then((data) => {
        if (alive) {
          setDirectMessageEmailEnabled(Boolean(data.enabled));
        }
      })
      .catch(() => {
        // Preference loading must not prevent dashboard access.
      });

    return () => {
      alive = false;
    };
  }, [session]);

  async function updateDirectMessageEmailPreference(enabled) {
    if (!session?.access_token) return;

    setSavingEmailPreference(true);
    setEmailPreferenceNotice('');

    try {
      const data = await apiRequest(
        '/notifications/direct-message-email-preference',
        {
          token: session.access_token,
          method: 'PUT',
          body: { enabled },
        }
      );

      setDirectMessageEmailEnabled(Boolean(data.enabled));
      setEmailPreferenceNotice(
        enabled
          ? 'Email copies enabled.'
          : 'Email copies disabled; in-app messages remain on.'
      );
    } catch (error) {
      setEmailPreferenceNotice(
        error.message || 'Could not save email preference.'
      );
    } finally {
      setSavingEmailPreference(false);
    }
  }

  // Refresh notifications periodically and on application events.
  useEffect(() => {
    if (!session?.access_token) {
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError('');
      return undefined;
    }

    let alive = true;

    const loadInbox = async () => {
      try {
        const data = await apiRequest('/notifications/inbox', {
          token: session.access_token,
        });

        if (!alive) return;

        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
        setNotificationError('');
      } catch (error) {
        if (alive) {
          setNotificationError(
            error.message || 'Notifications are unavailable.'
          );
        }
      }
    };

    loadInbox();

    const timer = window.setInterval(loadInbox, 45000 + Math.floor(Math.random() * 15000));
    const refresh = () => loadInbox();

    window.addEventListener('hysmart:notifications-refresh', refresh);

    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(
        'hysmart:notifications-refresh',
        refresh
      );
    };
  }, [session]);

  // Apply the selected theme.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem('hysmart-theme', theme);
    } catch {
      // Theme still applies for the current session.
    }
  }, [theme]);

  const isOwner = Boolean(
    workspace?.companies?.some((company) =>
      company.status === 'active' && ['COMPANY_OWNER', 'COMPANY_ADMIN', 'COMPANY_DIRECTOR'].includes(
        company.role
      )
    )
  );

  const isManagementLeader = Boolean(workspace?.companies?.some((company) => company.status === 'active' && ['COMPANY_OWNER', 'COMPANY_DIRECTOR'].includes(String(company.role || '').toUpperCase())));

  const activeStationRoles = (workspace?.stationMemberships || [])
    .filter((member) => member.status === 'active')
    .map((member) => member.role);

  const stationRole = activeStationRoles.includes('STATION_MANAGER')
    ? 'STATION_MANAGER'
    : activeStationRoles.includes('ATTENDANT')
      ? 'ATTENDANT'
      : null;
  const enterpriseRestrictions = workspace?.access?.enterpriseRestrictions || {};
  const enterpriseFeatureLocked = Boolean(
    (isOwner && enterpriseRestrictions.ownerRestricted) ||
    (stationRole === 'STATION_MANAGER' && enterpriseRestrictions.managerRestricted)
  );

  const visibleLinks = useMemo(() => {
    let base;

    if (isOwner) {
      base = [
        ...links.filter(([to]) => to !== '/attendance' && (to !== '/management-queries' || isManagementLeader || stationRole === 'STATION_MANAGER')),
        ['/user-guide/owner', 'Owner user guide', BookOpen],
      ];
    } else if (stationRole === 'STATION_MANAGER') {
      base = [
        ...links.filter(([to]) => managerRoutes.has(to)),
        ['/user-guide/manager', 'Manager user guide', BookOpen],
      ];
    } else if (stationRole === 'ATTENDANT') {
      base = [
        ...links.filter(([to]) => attendantRoutes.has(to)).map(([to, label, Icon]) =>
          to === '/' ? [to, 'My workboard', Icon] : to === '/accountability' ? [to, 'Cash handovers', Icon] : [to, label, Icon]
        ),
        ['/user-guide/attendant', 'Attendant user manual', BookOpen],
      ];
    } else {
      base = [
        ...links.filter(([to]) => generalRoutes.has(to)),
        ['/user-guide', 'User guide', BookOpen],
      ];
    }

    const withGroup = groupMember && !base.some(([to]) => to === '/group-enterprise')
      ? [...base, ['/group-enterprise', 'Group Enterprise', Network]]
      : base;
    const available = enterpriseFeatureLocked
      ? withGroup.filter(([to]) => to !== '/price-intelligence')
      : withGroup;
    return isCreatorAdmin
      ? [['/creator', 'Creator Administrator', Crown], ...available]
      : available;
  }, [isOwner, isManagementLeader, stationRole, isCreatorAdmin, groupMember, enterpriseFeatureLocked]);

  async function logout() {
    await signOut();
    nav('/login', { replace: true });
  }

  async function openNotification(item) {
    try {
      if (!item.read_at) {
        await apiRequest(`/notifications/inbox/${item.id}/read`, {
          token: session.access_token,
          method: 'PATCH',
        });

        setNotifications((rows) =>
          rows.map((row) =>
            row.id === item.id
              ? { ...row, read_at: new Date().toISOString() }
              : row
          )
        );

        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch (error) {
      setNotificationError(
        error.message || 'Unable to mark notification as read.'
      );
    }

    setNotificationsOpen(false);
    nav(item.action_path || '/alerts');
  }

  async function acknowledgeNotification(item) {
    try {
      const result = await apiRequest(
        `/notifications/inbox/${item.id}/acknowledge`,
        {
          token: session.access_token,
          method: 'POST',
        }
      );

      setNotifications((rows) =>
        rows.map((row) =>
          row.id === item.id
            ? {
                ...row,
                acknowledged_at:
                  result.acknowledgedAt || new Date().toISOString(),
              }
            : row
        )
      );

      setNotificationError('');
    } catch (error) {
      setNotificationError(
        error.message || 'Unable to acknowledge this message.'
      );
    }
  }

  async function markAllRead() {
    const unread = notifications.filter((item) => !item.read_at);
    const markedAt = new Date().toISOString();
    const successfulIds = new Set();
    const failures = [];

    for (const item of unread) {
      try {
        await apiRequest(`/notifications/inbox/${item.id}/read`, {
          token: session.access_token,
          method: 'PATCH',
        });

        successfulIds.add(item.id);
      } catch (error) {
        failures.push(error);
      }
    }

    setNotifications((rows) =>
      rows.map((row) =>
        successfulIds.has(row.id)
          ? { ...row, read_at: row.read_at || markedAt }
          : row
      )
    );

    setUnreadCount((count) =>
      Math.max(0, count - successfulIds.size)
    );

    if (failures.length) {
      setNotificationError(
        `Marked ${successfulIds.size} of ${unread.length} notifications as read. ${
          failures[0].message ||
          'Some notifications could not be updated.'
        }`
      );
    } else {
      setNotificationError('');
    }
  }

  if (isOwner && location.pathname === '/attendance') {
    return <Navigate to="/" replace />;
  }

  if (!isOwner && ownerOnlyRoutes.has(location.pathname)) {
    return <Navigate to="/" replace />;
  }

  if (
    stationRole === 'ATTENDANT' &&
    !attendantRoutes.has(location.pathname) &&
    location.pathname !== '/user-guide/attendant'
  ) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <Brand />

        <div className="side-caption">WORKSPACE</div>

        <nav>
          {isOwner ? <>
            {visibleLinks.filter(([to]) => ownerPrimaryRoutes.has(to)).map(([to, label, Icon]) => (
              <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} onMouseEnter={() => preloadRoute(to)} onFocus={() => preloadRoute(to)}>
                <Icon size={18} />{label}
              </NavLink>
            ))}
            <details className="sidebar-more-tools" open={!ownerPrimaryRoutes.has(location.pathname)}>
              <summary><MoreHorizontal size={18}/>More tools</summary>
              {visibleLinks.filter(([to]) => !ownerPrimaryRoutes.has(to)).map(([to, label, Icon]) => (
                <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} onMouseEnter={() => preloadRoute(to)} onFocus={() => preloadRoute(to)}>
                  <Icon size={18} />{label}
                </NavLink>
              ))}
            </details>
          </> : visibleLinks.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} onMouseEnter={() => preloadRoute(to)} onFocus={() => preloadRoute(to)}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            className="theme-toggle"
            onClick={() =>
              setTheme((current) =>
                current === 'dark' ? 'light' : 'dark'
              )
            }
            aria-label={`Switch to ${
              theme === 'dark' ? 'light' : 'dark'
            } theme`}
          >
            <span>
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              {theme === 'dark'
                ? 'Light appearance'
                : 'Dark appearance'}
            </span>

            <span
              className={`toggle-track ${
                theme === 'dark' ? 'toggle-on' : ''
              }`}
            >
              <i />
            </span>
          </button>

          <div className="user-chip">
            <span className="avatar">
              {(user?.email || 'U')[0].toUpperCase()}
            </span>

            <span className="user-meta">
              <b>{user?.user_metadata?.full_name || user?.user_metadata?.name || workspaceRoleLabel}</b>
              <small>{user?.email || user?.phone || 'Signed in'}</small>
            </span>
          </div>

          <button className="nav-logout" onClick={logout}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="main-area">
        {(!networkOnline || offlineQueueSummary.pending > 0 || offlineQueueSummary.needsReview > 0 || offlineQueueSummary.unavailable) && <div role="status" aria-live="polite" style={{ margin: '12px 20px 0', padding: '11px 14px', border: `1px solid ${!networkOnline || offlineQueueSummary.needsReview ? '#e3c98c' : '#b8d9c5'}`, borderRadius: 10, background: !networkOnline || offlineQueueSummary.needsReview ? '#fff8e7' : '#effaf3', color: !networkOnline || offlineQueueSummary.needsReview ? '#72551a' : '#245b39', fontSize: 12, lineHeight: 1.5 }}><strong>{!networkOnline ? 'You are offline.' : 'Connection restored.'}</strong> {offlineQueueSummary.pending > 0 ? `${offlineQueueSummary.pending} offline operation${offlineQueueSummary.pending === 1 ? '' : 's'} waiting to synchronize. ` : ''}{offlineQueueSummary.needsReview > 0 ? `${offlineQueueSummary.needsReview} saved operation${offlineQueueSummary.needsReview === 1 ? '' : 's'} need review and will not be resent automatically. ` : ''}{offlineQueueSummary.unavailable ? 'The device queue could not be checked. ' : ''}Meter readings and idempotent sales collections can be queued. Collections still need a valid server-side reading and open cashier shift when synchronized; stock checks, shift actions and reconciliation remain online-only. <button type="button" onClick={() => nav('/sales')} style={{ border: 0, background: 'transparent', color: 'inherit', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>Open Sales &amp; Reconciliation</button></div>}
        <div className="notification-center-anchor">
          <button
            className="notification-center-trigger"
            onClick={() =>
              setNotificationsOpen((current) => !current)
            }
            aria-label={`Notifications, ${unreadCount} unread`}
            aria-expanded={notificationsOpen}
          >
            <BellRing size={20} />
            {unreadCount > 0 && (
              <span className="notification-count">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <section
              className="notification-popover"
              aria-label="Notification centre"
            >
              <div className="notification-popover-heading">
                <div>
                  <b>Notifications</b>
                  <small>{unreadCount} unread</small>
                </div>

                <div className="notification-popover-actions">
                  <button
                    onClick={markAllRead}
                    disabled={!unreadCount}
                    title="Mark all as read"
                    aria-label="Mark all as read"
                  >
                    <Check size={16} />
                  </button>

                  <button
                    onClick={() => setNotificationsOpen(false)}
                    title="Close notifications"
                    aria-label="Close notifications"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {notificationError && (
                <p className="notification-error" role="status">
                  {notificationError}
                </p>
              )}

              {notifications.length ? (
                <div className="notification-list">
                  {notifications.map((item) => (
                    <article
                      key={item.id}
                      className={`notification-item ${
                        item.read_at ? '' : 'notification-unread'
                      }`}
                    >
                      <span
                        className={`notification-severity severity-${
                          item.severity || 'info'
                        }`}
                      />

                      <div className="notification-item-copy">
                        {item.message_type === 'direct' && item.senderRole && (
                          <small className="notification-sender">
                            Sender role: {item.senderRole.replaceAll('_', ' ')}
                          </small>
                        )}
                        <button
                          className="notification-open-message"
                          onClick={() => openNotification(item)}
                        >
                          <b>{item.title}</b>
                          <span>{item.message}</span>
                        </button>

                        <small>
                          {new Date(item.created_at).toLocaleString()}
                        </small>

                        {item.requires_acknowledgement && (
                          <div className="notification-ack-row">
                            {item.acknowledged_at ? (
                              <span className="status-pill status-success">
                                Acknowledged
                              </span>
                            ) : (
                              <button
                                className="btn btn-primary notification-ack-btn"
                                onClick={() =>
                                  acknowledgeNotification(item)
                                }
                              >
                                Acknowledge instruction
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {!item.read_at && (
                        <i className="notification-unread-dot" />
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="notification-empty">
                  <BellRing size={22} />
                  <b>You're all caught up</b>
                  <span>
                    New operational messages will appear here.
                  </span>
                </div>
              )}

              <div className="notification-email-setting">
                <label>
                  <input
                    type="checkbox"
                    checked={directMessageEmailEnabled}
                    disabled={savingEmailPreference}
                    onChange={(event) =>
                      updateDirectMessageEmailPreference(
                        event.target.checked
                      )
                    }
                  />

                  <span>
                    <b>Email copies of staff messages</b>
                    <small>
                      Optional; messages always appear here.
                    </small>
                  </span>
                </label>

                {emailPreferenceNotice && (
                  <small role="status">{emailPreferenceNotice}</small>
                )}
              </div>

              <button
                className="notification-view-all"
                onClick={() => {
                  setNotificationsOpen(false);
                  nav('/alerts');
                }}
              >
                View operational alerts
              </button>
            </section>
          )}
        </div>

        <header className="mobile-top">
          <button
            className="icon-btn"
            onClick={() => setOpen((current) => !current)}
            aria-label="Toggle menu"
          >
            {open ? <X /> : <Menu />}
          </button>

          <Brand />

          <button
            className="icon-btn"
            onClick={() =>
              setTheme((current) =>
                current === 'dark' ? 'light' : 'dark'
              )
            }
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
        </header>

        <div className="page-content">
          {enterpriseFeatureLocked && !creatorRoute && (
            <div className="notification-error" role="status" style={{ marginBottom: 16 }}>
              <strong>Enterprise payment overdue — selected features restricted.</strong>{' '}
              {enterpriseRestrictions.stage >= 2
                ? 'Advanced intelligence and selected non-essential manager tools are restricted. Sales, meter readings, attendance, inventory, audit trails and historical records remain available.'
                : 'Selected owner/director features, including advanced intelligence, new branch creation, staff invitations and non-essential company configuration changes, are restricted. Essential station operations remain available.'}{' '}
              <button type="button" className="text-btn" onClick={() => nav('/billing')}>Open billing</button>
            </div>
          )}
          {location.pathname === '/price-intelligence' && enterpriseFeatureLocked ? (
            <section className="content-card" role="alert">
              <h2>Advanced intelligence temporarily restricted</h2>
              <p>This feature is temporarily unavailable under the current Enterprise billing status. Essential station operations and historical records remain accessible.</p>
              <button type="button" className="btn btn-primary" onClick={() => nav('/billing')}>View billing</button>
            </section>
          ) : creatorRoute &&
          !creatorAccessChecked &&
          session?.access_token ? (
            <div className="page-loading" role="status">
              Checking Creator Administrator access…
            </div>
          ) : creatorRoute && !isCreatorAdmin ? (
            <section className="page-content">
              <div className="notification-error" role="alert">
                You do not have permission to access the App Creator
                Administrator console.
              </div>
              <button
                className="btn btn-primary"
                onClick={() => nav('/', { replace: true })}
              >
                Return to company workspace
              </button>
            </section>
          ) : (
            <Outlet />
          )}
        </div>

        {!enterpriseFeatureLocked && <SmartCoach userId={user?.id} role={isOwner ? 'owner' : stationRole === 'STATION_MANAGER' ? 'manager' : stationRole === 'ATTENDANT' ? 'attendant' : 'general'} />}

      <footer className="app-footer">
          HySmart Station <span>•</span> Keep every shift accountable.
        </footer>
      </main>

      {open && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}
    </div>
  );
}
