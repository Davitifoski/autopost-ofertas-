import {
  CalendarClock,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  Send,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/app';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onSignOut: () => void;
  userName: string;
  userEmail: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  stage?: string;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Produtos', icon: Package },
  { id: 'destinations', label: 'Destinos', icon: Share2 },
  { id: 'new-post', label: 'Nova publicação', icon: Send },
  { id: 'schedules', label: 'Agendamentos', icon: CalendarClock, stage: 'Etapa 3' },
  { id: 'history', label: 'Histórico', icon: History, stage: 'Etapa 3' },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  onSignOut,
  userName,
  userEmail,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#12161B] border-r border-[#242B35]">
      <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-[#242B35]">
        <BrandMark />
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#171C23] hover:text-[#F1F5F9] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-500/12 text-emerald-300'
                  : 'text-[#94A3B8] hover:bg-[#171C23] hover:text-[#F1F5F9]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive
                      ? 'text-emerald-400'
                      : 'text-[#64748B] group-hover:text-[#CBD5E1]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.stage && (
                <span className="text-[11px] font-normal text-[#64748B] shrink-0">
                  {item.stage}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[#242B35] p-3 space-y-2">
        <div className="px-3.5 py-2">
          <p className="truncate text-sm font-medium text-[#F1F5F9]">{userName}</p>
          <p className="truncate text-xs text-[#64748B]">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#94A3B8] hover:bg-red-500/10 hover:text-red-300 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Fechar navegação"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 transition-opacity"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
