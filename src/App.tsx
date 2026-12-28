import { useCallback, useEffect, useState } from 'react';
import { Loader2, Menu } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar } from './components/Sidebar';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { DestinationsPage } from './pages/DestinationsPage';
import { NewPostPage } from './pages/NewPostPage';
import { SettingsPage } from './pages/SettingsPage';
import { StagePlaceholderPage } from './pages/StagePlaceholderPage';
import { runDatabaseDiagnostics } from './services/databaseCheck';
import type { ConnectionSummary, NavSection } from './types/app';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  products: 'Produtos',
  destinations: 'Destinos',
  'new-post': 'Nova publicação',
  schedules: 'Agendamentos',
  history: 'Histórico',
  settings: 'Configurações',
};

function ProtectedWorkspace() {
  const { user, loading, isPasswordRecovery, signOut } = useAuth();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<ConnectionSummary | null>(null);
  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);

  const handleRunDiagnostics = useCallback(async () => {
    setDiagnosticsLoading(true);
    try {
      const result = await runDatabaseDiagnostics();
      setDiagnostics(result);
    } finally {
      setDiagnosticsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && !isPasswordRecovery) {
      void handleRunDiagnostics();
    }
  }, [user, isPasswordRecovery, handleRunDiagnostics]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0E11] text-[#CBD5E1]">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" aria-hidden="true" />
          <span>Verificando sessão...</span>
        </div>
      </div>
    );
  }

  if (!user || isPasswordRecovery) {
    return <AuthPage />;
  }

  const userName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Usuário';
  const userEmail = user.email ?? '';

  const handleSignOut = async () => {
    await signOut();
    setActiveSection('dashboard');
    setDiagnostics(null);
  };

  return (
    <div className="min-h-screen bg-[#0B0E11] text-[#F1F5F9]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onSignOut={handleSignOut}
        userName={userName}
        userEmail={userEmail}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#242B35] bg-[#0B0E11]/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#242B35] bg-[#12161B] text-[#CBD5E1] hover:bg-[#171C23] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#64748B] whitespace-nowrap">
                AutoPost Multiofertas
              </span>
              <span className="hidden sm:inline text-[#475569]" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#F1F5F9] truncate whitespace-nowrap">
                {SECTION_TITLES[activeSection]}
              </span>
            </div>
          </div>

          <span className="font-mono text-[11px] text-[#64748B] whitespace-nowrap shrink-0">
            America/Sao_Paulo
          </span>
        </header>

        <main className="flex-1 px-4 py-7 sm:px-8 lg:py-9">
          <div className="mx-auto w-full max-w-6xl">
            {activeSection === 'dashboard' && (
              <DashboardPage
                diagnostics={diagnostics}
                diagnosticsLoading={diagnosticsLoading}
                onRunDiagnostics={handleRunDiagnostics}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'products' && (
              <ProductsPage onDataChanged={() => void handleRunDiagnostics()} />
            )}

            {activeSection === 'destinations' && (
              <DestinationsPage onDataChanged={() => void handleRunDiagnostics()} />
            )}

            {activeSection === 'new-post' && (
              <NewPostPage
                onDataChanged={() => void handleRunDiagnostics()}
                onNavigate={(sec) => setActiveSection(sec)}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsPage
                onRunDiagnostics={handleRunDiagnostics}
                diagnosticsLoading={diagnosticsLoading}
              />
            )}

            {(activeSection === 'schedules' || activeSection === 'history') && (
              <StagePlaceholderPage
                section={activeSection}
                diagnostics={diagnostics}
                onBackToDashboard={() => setActiveSection('dashboard')}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ProtectedWorkspace />
    </AuthProvider>
  );
}
