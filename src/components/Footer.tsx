import type { ActivePage } from './Navbar';

interface FooterProps {
  onNavigate: (page: ActivePage, sectionId?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-white/8 bg-[#0A0A0A] py-12 text-sm text-[#A6A29A]">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-start lg:px-8">
        <div className="max-w-xs">
          <span className="font-display text-2xl font-semibold text-[#F5F3EF]">Irmãos Dias</span>
          <p className="mt-2 text-xs leading-relaxed text-[#A6A29A]">
            Barbearia masculina em ambiente reservado. Segunda a sábado, das 09:00 às 20:00.
          </p>
        </div>

        <div className="flex flex-wrap gap-10 text-xs">
          <div className="flex flex-col gap-2.5">
            <span className="font-semibold text-[#F5F3EF]">Navegação</span>
            <button
              type="button"
              onClick={() => onNavigate('home', 'servicos')}
              className="text-left hover:text-[#C89B4D] cursor-pointer"
            >
              Serviços
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'planos')}
              className="text-left hover:text-[#C89B4D] cursor-pointer"
            >
              Planos Mensais
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home', 'agendar')}
              className="text-left hover:text-[#C89B4D] cursor-pointer"
            >
              Agendar Corte
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            <span className="font-semibold text-[#F5F3EF]">Contato</span>
            <span>Av. Principal, 1.420 · Centro</span>
            <span className="tabular-nums">(11) 99000-1000</span>
            <span>contato@irmaosdias.com.br</span>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-7xl border-t border-white/8 px-4 pt-6 text-xs text-[#7D7972] sm:px-6 lg:px-8">
        © 2026 Barbearia Irmãos Dias. Todos os direitos reservados.
      </div>
    </footer>
  );
}
