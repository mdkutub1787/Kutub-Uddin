import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogoIcon } from './PayLedgerIcons';

export default function AppLayout() {
  const { user, unreadCount, logout, logoutAll } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);
  const role = user?.role || 'USER';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    {
      to: '/operations',
      label:
        role === 'AGENT'
          ? 'Agent Cash In & Send'
          : 'Send Money & Cash Out',
      icon: ArrowLeftRight,
    },
    { to: '/transactions', label: 'Transactions & Ledger', icon: History },
    { to: '/beneficiaries', label: 'Beneficiaries', icon: Users },
    {
      to: '/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount,
    },
    ...(role === 'ADMIN'
      ? [{ to: '/admin', label: 'Admin Portal', icon: Shield }]
      : []),
    { to: '/profile', label: 'Profile & Security', icon: UserCheck },
  ];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={closeSidebar}
      />
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <BrandLogoIcon size={22} />
          </div>
          <div>
            <div className="brand-title">PayLedger</div>
            <div className="brand-sub">
              {role === 'ADMIN'
                ? 'Admin Treasury'
                : role === 'AGENT'
                ? 'Agent Portal'
                : 'Personal Wallet'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-btn"
            style={{ marginLeft: 'auto', color: '#fff', borderColor: '#334155' }}
            onClick={closeSidebar}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                <span className="nav-link-left">
                  <Icon size={18} />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="row-between" style={{ gap: '0.4rem' }}>
              <div className="sidebar-user-name">
                {user?.fullName ||
                  `${user?.firstName || ''} ${user?.lastName || ''}`}
              </div>
              {role !== 'USER' && (
                <span className="badge badge-success">{role}</span>
              )}
            </div>
            <div className="sidebar-user-meta mono">{user?.phone}</div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm btn-full"
            onClick={logout}
          >
            <LogOut size={15} />
            Sign Out
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-full"
            style={{ color: '#94a3b8' }}
            onClick={logoutAll}
          >
            <ShieldCheck size={15} />
            Sign Out All Devices
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <h2 className="page-title">PayLedger Portal</h2>
          </div>

          <div className="row-actions">
            {role === 'ADMIN' && (
              <NavLink to="/admin" className="btn btn-secondary btn-sm">
                <Shield size={15} />
                Admin Cash In
              </NavLink>
            )}
            <NavLink to="/operations" className="btn btn-primary btn-sm">
              <ArrowLeftRight size={15} />
              {role === 'AGENT' ? 'Agent Cash In' : 'Quick Transfer'}
            </NavLink>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
