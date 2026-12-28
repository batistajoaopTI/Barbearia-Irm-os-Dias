interface HeroSectionProps {
  onBookClick: () => void;
  onPlansClick: () => void;
}

export function HeroSection({ onBookClick, onPlansClick }: HeroSectionProps) {
  return (
    <section id="inicio" className="relative bg-[#0D0D0D]">
      <div className="relative min-h-[600px] w-full overflow-hidden lg:min-h-[680px]">
        <img
          src="/src/assets/images/hero_barbershop_dark_1798493614477.jpg"
          alt="Interior sofisticado da Barbearia Irmãos Dias com iluminação âmbar e cadeiras de couro"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0D0D0D]/95 via-[#0D0D0D]/72 to-[#0D0D0D]/28"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-transparent to-[#0D0D0D]/30"
        />

        <div className="relative mx-auto flex min-h-[600px] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 lg:min-h-[680px] lg:px-8">
          <div className="max-w-2xl">
            <p className="mb-4 text-sm font-medium tracking-wide text-[#C89B4D]">
              Barbearia Irmãos Dias · Tradição desde 2016
            </p>
            <h1
              className="font-display font-semibold leading-[1.06] tracking-tight text-[#F5F3EF]"
              style={{ fontSize: 'clamp(2.6rem, 5.2vw, 4.4rem)' }}
            >
              Precisão na navalha. Presença em cada detalhe.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#D0CCC4] sm:text-lg">
              Cortes clássicos e degradês de alto padrão executados por especialistas, com agenda
              online em tempo real e clube de assinaturas mensais ilimitadas.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onBookClick}
                className="inline-flex h-12 items-center justify-center rounded-sm bg-[#C89B4D] px-8 text-sm font-semibold tracking-wide text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] whitespace-nowrap cursor-pointer"
              >
                Agendar Corte
              </button>
              <button
                type="button"
                onClick={onPlansClick}
                className="inline-flex h-12 items-center justify-center rounded-sm border border-[#C89B4D]/55 bg-[#0D0D0D]/55 px-7 text-sm font-medium text-[#F5F3EF] transition-colors hover:border-[#C89B4D] hover:text-[#C89B4D] whitespace-nowrap cursor-pointer"
              >
                Assinar Clube
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width horizontal info bar below hero split */}
      <div className="border-y border-white/8 bg-[#121212]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-white/8 px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:divide-x lg:px-8">
          <div className="py-5 sm:pr-6">
            <p className="text-xs text-[#A6A29A]">Funcionamento</p>
            <p className="mt-1 text-sm font-medium text-[#F5F3EF] tabular-nums">
              Segunda a sábado · 09:00–20:00
            </p>
          </div>
          <div className="py-5 sm:pl-6 lg:px-6">
            <p className="text-xs text-[#A6A29A]">Endereço</p>
            <p className="mt-1 text-sm font-medium text-[#F5F3EF]">
              Av. Principal, 1.420 · Centro
            </p>
          </div>
          <div className="py-5 sm:pr-6 lg:px-6">
            <p className="text-xs text-[#A6A29A]">Clube Mensal</p>
            <p className="mt-1 text-sm font-medium text-[#F5F3EF] tabular-nums">
              A partir de R$ 54,90 / mês
            </p>
          </div>
          <div className="py-5 sm:pl-6">
            <p className="text-xs text-[#A6A29A]">Atendimento</p>
            <p className="mt-1 text-sm font-medium text-[#F5F3EF] tabular-nums">
              (11) 99000-1000 · Hora marcada
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
