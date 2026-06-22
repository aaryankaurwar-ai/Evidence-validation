import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Upload, FileText, LogOut, Shield, Users
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../hooks/useAuth';

interface SidebarProps {
  admin?: boolean;
}

export function Sidebar({ admin = false }: SidebarProps) {
  const { user, logout } = useAuth();

  const userNav = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/upload', icon: Upload, label: 'Upload RCM' },
    { to: '/sessions', icon: FileText, label: 'My Sessions' },
  ];

  const adminNav = [
    { to: '/admin/sessions', icon: FileText, label: 'All Sessions' },
    { to: '/admin/users', icon: Users, label: 'User Management' },
    { to: '/upload', icon: Upload, label: 'Upload RCM' },
  ];

  const navItems = admin ? adminNav : userNav;

  return (
    <aside className="w-64 min-h-screen bg-[#1B4B8A] flex flex-col">
      <div className="px-6 py-6 border-b border-blue-700">
        <div className="flex items-center gap-2">
          <Shield className="h-7 w-7 text-white" />
          <div>
            <p className="text-white font-bold text-sm leading-tight">Evidence</p>
            <p className="text-blue-200 text-xs">Validation System</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => clsx(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-white/20 text-white'
                : 'text-blue-200 hover:bg-white/10 hover:text-white'
            )}
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-blue-700">
        <div className="flex items-center gap-3 mb-3 px-1">
          <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
            {user?.name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="min-w-0">
            <p className="text-white text-xs font-medium truncate">{user?.name || 'User'}</p>
            <p className="text-blue-300 text-xs truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center gap-2 px-3 py-2 text-blue-200 hover:text-white hover:bg-white/10 rounded-lg text-sm transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}
