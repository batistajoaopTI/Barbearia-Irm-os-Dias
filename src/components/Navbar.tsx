import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AuthUser } from '../types';

export type ActivePage = 'home' | 'acesso' | 'cliente' | 'admin' | 'admin-pro';

interface NavbarProps {
  activePage: ActivePage;
  user: AuthUser | null;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onLogout: () => void;
}

export function Navbar({ activePage, user, onNavigate, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (page: ActivePage, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(page, sectionId);
  };

  const portalPage: ActivePage =
    user?.role === 'AdminPro'
      ? 'admin-pro'
      : user?.role === 'Admin'
      ? 'admin'
      : user?.role === 'Cliente'
      ? 'cliente'
      : 'acesso';

  const portalLabel =
    user?.role === 'AdminPro'
      ? 'Painel Pro'
      : user?.role === 'Admin'
      ? 'Painel Admin'
      : user?.role === 'Cliente'
      ? 'Minha Conta'
      : 'Acesso';

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0D0D0D]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element brand wordmark */}
        <button
          type="button"
          onClick={() => go('home')}
          className="font-display text-2xl font-semibold tracking-tight text-[#F5F3EF] transition-colors hover:text-[#C89B4D] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Irmãos Dias
        </button>

        {/* Zone 2: 4–5 clean single-line text navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-7 text-sm font-medium text-[#A6A29A] md:flex"
        >
          <button
            type="button"
            onClick={() => go('home', 'inicio')}
            className={`transition-colors hover:text-[#F5F3EF] whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'home' ? 'text-[#F5F3EF]' : ''
            }`}
          >
            Início
          </button>
          <button
            type="button"
            onClick={() => go('home', 'servicos')}
            className="transition-colors hover:text-[#F5F3EF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Serviços
          </button>
          <button
            type="button"
            onClick={() => go('home', 'planos')}
            className="transition-colors hover:text-[#F5F3EF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Planos
          </button>
          <button
            type="button"
            onClick={() => go(portalPage)}
            className={`transition-colors hover:text-[#F5F3EF] whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === portalPage ? 'text-[#C89B4D]' : ''
            }`}
          >
            {portalLabel}
          </button>
          {user && user.role === 'AdminPro' && (
            <button
              type="button"
              onClick={() => go('admin')}
              className={`transition-colors hover:text-[#F5F3EF] whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'admin' ? 'text-[#C89B4D]' : ''
              }`}
            >
              Equipe
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => (activePage === 'home' ? onLogout() : go('home', 'agendar'))}
              className="hidden rounded-sm bg-[#C89B4D] px-5 py-2 text-xs font-semibold tracking-wide text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] whitespace-nowrap shrink-0 md:inline-flex cursor-pointer"
            >
              {activePage === 'home' ? 'Sair' : 'Agendar Corte'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go('home', 'agendar')}
              className="hidden rounded-sm bg-[#C89B4D] px-5 py-2 text-xs font-semibold tracking-wide text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] whitespace-nowrap shrink-0 md:inline-flex cursor-pointer"
            >
              Agendar Corte
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-[#F5F3EF] hover:bg-white/5 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-white/8 bg-[#121212] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => go('home', 'inicio')}
              className="flex h-11 items-center rounded-sm px-3 text-left text-sm font-medium text-[#F5F3EF] hover:bg-white/5"
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => go('home', 'servicos')}
              className="flex h-11 items-center rounded-sm px-3 text-left text-sm font-medium text-[#A6A29A] hover:bg-white/5 hover:text-[#F5F3EF]"
            >
              Serviços & Equipe
            </button>
            <button
              type="button"
              onClick={() => go('home', 'planos')}
              className="flex h-11 items-center rounded-sm px-3 text-left text-sm font-medium text-[#A6A29A] hover:bg-white/5 hover:text-[#F5F3EF]"
            >
              Planos Mensais
            </button>
            <button
              type="button"
              onClick={() => go(portalPage)}
              className="flex h-11 items-center rounded-sm px-3 text-left text-sm font-medium text-[#C89B4D] hover:bg-white/5"
            >
              {portalLabel}
            </button>
            {user && user.role === 'AdminPro' && (
              <button
                type="button"
                onClick={() => go('admin')}
                className="flex h-11 items-center rounded-sm px-3 text-left text-sm font-medium text-[#A6A29A] hover:bg-white/5 hover:text-[#F5F3EF]"
              >
                Painel da Equipe
              </button>
            )}
            <div className="mt-3 border-t border-white/8 pt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => go('home', 'agendar')}
                className="flex h-11 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-sm font-semibold text-[#0D0D0D]"
              >
                Agendar Corte
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="flex h-11 w-full items-center justify-center rounded-sm border border-white/15 text-sm font-medium text-[#F5F3EF]"
                >
                  Encerrar Sessão
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
