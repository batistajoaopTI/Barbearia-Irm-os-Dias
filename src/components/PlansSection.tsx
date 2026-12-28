import { useState } from 'react';
import { Check } from 'lucide-react';
import type { AssinaturaAtiva, AuthUser, Plano } from '../types';
import { formatBRL } from '../utils/format';

interface PlansSectionProps {
  planos: Plano[];
  user: AuthUser | null;
  assinaturaAtiva: AssinaturaAtiva | null;
  subscribingPlanId: number | null;
  onSubscribe: (plano: Plano) => void;
}

type CategoryFilter = 'Cabelo' | 'Cabelo + Barba' | 'Barba' | 'Todos';

export function PlansSection({
  planos,
  user,
  assinaturaAtiva,
  subscribingPlanId,
  onSubscribe,
}: PlansSectionProps) {
  const [categoria, setCategoria] = useState<CategoryFilter>('Todos');

  const categoriesOrder: Array<'Cabelo' | 'Cabelo + Barba' | 'Barba'> = [
    'Cabelo',
    'Cabelo + Barba',
    'Barba',
  ];

  const visibleCategories =
    categoria === 'Todos' ? categoriesOrder : categoriesOrder.filter((c) => c === categoria);

  return (
    <section id="planos" className="border-t border-white/8 bg-[#0D0D0D] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#C89B4D]">03. Clube Irmãos Dias</p>
            <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#F5F3EF] sm:text-5xl">
              Planos mensais por assinatura
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A6A29A]">
              Mantenha o corte e a barba sempre alinhados com valor fixo mensal, benefícios em
              sobrancelha e descontos em serviços extras e produtos.
            </p>
          </div>

          {/* Interactive filter segmented control */}
          <div
            role="tablist"
            aria-label="Categorias de planos"
            className="inline-flex flex-wrap items-center gap-1 rounded-sm border border-white/10 bg-[#151515] p-1"
          >
            {(['Todos', 'Cabelo', 'Cabelo + Barba', 'Barba'] as CategoryFilter[]).map((item) => {
              const active = categoria === item;
              return (
                <button
                  key={item}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setCategoria(item)}
                  className={`rounded-sm px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#C89B4D] text-[#0D0D0D] font-semibold'
                      : 'text-[#A6A29A] hover:text-[#F5F3EF]'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-14 space-y-16">
          {visibleCategories.map((cat) => {
            const plansInCat = planos.filter((p) => p.categoria === cat);
            return (
              <div key={cat}>
                <div className="mb-6 flex items-baseline justify-between border-b border-white/8 pb-3">
                  <h3 className="font-display text-3xl font-semibold text-[#F5F3EF]">
                    Planos de {cat}
                  </h3>
                  <span className="text-xs text-[#A6A29A] tabular-nums">
                    {plansInCat.length} opções mensais
                  </span>
                </div>

                <div
                  className={`grid grid-cols-1 gap-6 ${
                    plansInCat.length === 2 ? 'md:grid-cols-2 lg:max-w-4xl' : 'md:grid-cols-3'
                  }`}
                >
                  {plansInCat.map((plano) => {
                    const isCurrent = assinaturaAtiva?.plano_id === plano.id;
                    const isBlack = plano.tier === 'Black';
                    const isLoading = subscribingPlanId === plano.id;

                    return (
                      <article
                        key={plano.id}
                        className={`flex flex-col border p-7 transition-colors ${
                          isBlack
                            ? 'border-[#C89B4D]/65 bg-[#181612]'
                            : 'border-white/10 bg-[#151515] hover:border-[#C89B4D]/40'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-medium text-[#C89B4D]">
                            {plano.categoria} · {plano.tier}
                          </span>
                          <span className="text-xs text-[#A6A29A]">{plano.dias_label}</span>
                        </div>

                        <h4 className="mt-2 font-display text-3xl font-semibold text-[#F5F3EF]">
                          Plano {plano.tier}
                        </h4>

                        <div className="mt-5 flex items-baseline gap-1.5 border-b border-white/8 pb-5">
                          <span className="font-mono text-3xl font-semibold text-[#F5F3EF] tabular-nums">
                            {formatBRL(plano.preco_mensal)}
                          </span>
                          <span className="text-xs text-[#A6A29A]">/ mês</span>
                        </div>

                        <ul className="mt-6 flex-1 space-y-3 text-sm text-[#D6D2CA]">
                          {plano.beneficios.map((ben) => (
                            <li key={ben} className="flex items-start gap-2.5 leading-snug">
                              <Check
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B4D]"
                                aria-hidden="true"
                              />
                              <span>{ben}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="mt-8 pt-2">
                          <button
                            type="button"
                            disabled={isCurrent || isLoading}
                            onClick={() => onSubscribe(plano)}
                            className={`flex h-11 w-full items-center justify-center rounded-sm text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                              isCurrent
                                ? 'border border-[#C89B4D]/50 bg-[#C89B4D]/12 text-[#C89B4D]'
                                : isBlack
                                ? 'bg-[#C89B4D] text-[#0D0D0D] hover:bg-[#D6AC63]'
                                : 'border border-[#C89B4D]/55 text-[#F5F3EF] hover:bg-[#C89B4D] hover:text-[#0D0D0D]'
                            }`}
                          >
                            {isCurrent
                              ? 'Plano ativo'
                              : isLoading
                              ? 'Ativando plano...'
                              : user
                              ? 'Assinar este plano'
                              : 'Assinar Clube'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
