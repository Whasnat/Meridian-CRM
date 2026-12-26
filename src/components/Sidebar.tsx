import { BarChart3, Building2, Kanban, LogOut, Users, X } from 'lucide-react';
import type { WorkspaceUser } from '../shared/types.ts';

export type NavSection = 'pipeline' | 'forecast' | 'companies' | 'contacts';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  user: WorkspaceUser;
  counts: {
    openDeals: number;
    companies: number;
    contacts: number;
  };
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Kanban;
}> = [
  { id: 'pipeline', label: 'Pipeline', icon: Kanban },
  { id: 'forecast', label: 'Forecast', icon: BarChart3 },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'contacts', label: 'Contacts', icon: Users },
];

export function Sidebar({
  active,
  onSelect,
  user,
  counts,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const initials = (user.displayName || user.email || 'U')
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleNav = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const getCount = (id: NavSection): number | null => {
    if (id === 'pipeline') return counts.openDeals;
    if (id === 'companies') return counts.companies;
    if (id === 'contacts') return counts.contacts;
    return null;
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 w-[248px] shrink-0">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-100 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('pipeline')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          Meridian CRM
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          const count = getCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600 ${
                isActive
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span className="text-xs font-mono tabular-nums text-slate-500">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.displayName ?? user.email}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center text-xs font-semibold shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 truncate">
              {user.displayName || user.email.split('@')[0]}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-full shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
