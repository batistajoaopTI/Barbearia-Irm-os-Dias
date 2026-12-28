import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminProDashboard } from './components/AdminProDashboard';
import { AuthView } from './components/AuthView';
import { BookingSection } from './components/BookingSection';
import { ClientPortal } from './components/ClientPortal';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar, type ActivePage } from './components/Navbar';
import { PlansSection } from './components/PlansSection';
import { ServicesAndTeam } from './components/ServicesAndTeam';
import type { AssinaturaAtiva, AuthUser, Barbeiro, Plano, Servico } from './types';
import { apiFetch } from './utils/format';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [planos, setPlanos] = useState<Plano[]>([]);

  // In-memory auth session only (never stored in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [assinaturaAtiva, setAssinaturaAtiva] = useState<AssinaturaAtiva | null>(null);

  const [preselectedBarberId, setPreselectedBarberId] = useState<number | null>(null);
  const [preselectedServiceId, setPreselectedServiceId] = useState<number | null>(null);
  const [pendingPlan, setPendingPlan] = useState<Plano | null>(null);
  const [subscribingPlanId, setSubscribingPlanId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadCatalog = async () => {
    try {
      const [b, s, p] = await Promise.all([
        apiFetch<Barbeiro[]>('/api/public/barbeiros'),
        apiFetch<Servico[]>('/api/public/servicos'),
        apiFetch<Plano[]>('/api/public/planos'),
      ]);
      setBarbeiros(b);
      setServicos(s);
      setPlanos(p);
    } catch {
      // Keep UI resilient if transient error happens
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const scrollToSection = (sectionId: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleNavigate = (page: ActivePage, sectionId?: string) => {
    if (page === 'admin' && (!user || (user.role !== 'Admin' && user.role !== 'AdminPro'))) {
      setActivePage('acesso');
      return;
    }
    if (page === 'admin-pro' && (!user || user.role !== 'AdminPro')) {
      setActivePage('acesso');
      return;
    }
    if (page === 'cliente' && !user) {
      setActivePage('acesso');
      return;
    }
    setActivePage(page);
    if (page === 'home' && sectionId) {
      scrollToSection(sectionId);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubscribe = async (plano: Plano) => {
    if (!user || !token) {
      setPendingPlan(plano);
      setActivePage('acesso');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSubscribingPlanId(plano.id);
    try {
      const res = await apiFetch<{ assinaturaAtiva: AssinaturaAtiva }>(
        '/api/planos/assinar',
        {
          method: 'POST',
          body: JSON.stringify({ planoId: plano.id }),
        },
        token
      );
      setAssinaturaAtiva(res.assinaturaAtiva);
      setPendingPlan(null);
      showToast(`Assinatura ativada: ${plano.nome}`);
      if (user.role === 'Cliente') {
        setActivePage('cliente');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao ativar assinatura.');
    } finally {
      setSubscribingPlanId(null);
    }
  };

  const handleAuthenticated = async (
    newToken: string,
    newUser: AuthUser,
    sub: AssinaturaAtiva | null
  ) => {
    setToken(newToken);
    setUser(newUser);
    setAssinaturaAtiva(sub);

    if (pendingPlan) {
      try {
        const res = await apiFetch<{ assinaturaAtiva: AssinaturaAtiva }>(
          '/api/planos/assinar',
          {
            method: 'POST',
            body: JSON.stringify({ planoId: pendingPlan.id }),
          },
          newToken
        );
        setAssinaturaAtiva(res.assinaturaAtiva);
        showToast(`Assinatura ativada: ${pendingPlan.nome}`);
      } catch {
        // Fallback to client portal where user can retry
      } finally {
        setPendingPlan(null);
      }
      setActivePage('cliente');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (newUser.role === 'AdminPro') {
      setActivePage('admin-pro');
    } else if (newUser.role === 'Admin') {
      setActivePage('admin');
    } else {
      setActivePage('cliente');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setAssinaturaAtiva(null);
    setPendingPlan(null);
    setActivePage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0D0D0D] text-[#F5F3EF]">
      <Navbar
        activePage={activePage}
        user={user}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 border border-[#C89B4D]/60 bg-[#171511] px-5 py-3 text-sm font-medium text-[#F5F3EF] shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      <main className="flex-1">
        {activePage === 'home' && (
          <>
            <HeroSection
              onBookClick={() => scrollToSection('agendar')}
              onPlansClick={() => scrollToSection('planos')}
            />
            <ServicesAndTeam
              barbeiros={barbeiros}
              servicos={servicos}
              onSelectService={(id) => {
                setPreselectedServiceId(id);
                scrollToSection('agendar');
              }}
              onSelectBarber={(id) => {
                setPreselectedBarberId(id);
                scrollToSection('agendar');
              }}
            />
            <PlansSection
              planos={planos}
              user={user}
              assinaturaAtiva={assinaturaAtiva}
              subscribingPlanId={subscribingPlanId}
              onSubscribe={handleSubscribe}
            />
            <BookingSection
              barbeiros={barbeiros}
              servicos={servicos}
              user={user}
              token={token}
              assinaturaAtiva={assinaturaAtiva}
              preselectedBarberId={preselectedBarberId}
              preselectedServiceId={preselectedServiceId}
              onBookingCreated={() => showToast('Agendamento salvo com sucesso.')}
              onRequireAuth={() => {
                setActivePage('acesso');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}

        {activePage === 'acesso' && (
          <AuthView
            pendingPlanName={pendingPlan?.nome ?? null}
            onAuthenticated={handleAuthenticated}
          />
        )}

        {activePage === 'cliente' && user && token && (
          <ClientPortal
            user={user}
            token={token}
            assinaturaAtiva={assinaturaAtiva}
            onSubscriptionChanged={setAssinaturaAtiva}
            onGoBook={() => handleNavigate('home', 'agendar')}
            onGoPlans={() => handleNavigate('home', 'planos')}
          />
        )}

        {activePage === 'admin' &&
          user &&
          token &&
          (user.role === 'Admin' || user.role === 'AdminPro') && (
            <AdminDashboard token={token} barbeiros={barbeiros} />
          )}

        {activePage === 'admin-pro' && user && token && user.role === 'AdminPro' && (
          <AdminProDashboard
            token={token}
            servicos={servicos}
            onCatalogUpdated={() => void loadCatalog()}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
