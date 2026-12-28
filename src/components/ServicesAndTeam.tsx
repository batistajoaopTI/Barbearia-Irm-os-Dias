import type { Barbeiro, Servico } from '../types';
import { formatBRL } from '../utils/format';

interface ServicesAndTeamProps {
  barbeiros: Barbeiro[];
  servicos: Servico[];
  onSelectService: (servicoId: number) => void;
  onSelectBarber: (barbeiroId: number) => void;
}

export function ServicesAndTeam({
  barbeiros,
  servicos,
  onSelectService,
  onSelectBarber,
}: ServicesAndTeamProps) {
  return (
    <>
      {/* Services Section */}
      <section id="servicos" className="bg-[#0D0D0D] py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between lg:col-span-5">
              <div>
                <p className="text-sm font-medium text-[#C89B4D]">01. Serviços Avulsos</p>
                <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#F5F3EF] sm:text-5xl">
                  Ritual clássico e acabamento moderno
                </h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A6A29A]">
                  Cada atendimento começa com conversa rápida de visagismo, lâmina descartável
                  individual e produtos de linha profissional.
                </p>
              </div>

              <div className="mt-8 overflow-hidden rounded-sm border border-white/8 bg-[#151515]">
                <img
                  src="/src/assets/images/service_razor_craft_1798493615347.jpg"
                  alt="Navalha de latão, pincel de barba e toalha quente em bancada escura"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>

            <div className="flex flex-col justify-center lg:col-span-7">
              <div className="divide-y divide-white/8 border-y border-white/8">
                {servicos.map((servico, idx) => (
                  <div
                    key={servico.id}
                    className="group flex flex-col justify-between gap-4 py-6 transition-colors sm:flex-row sm:items-center"
                  >
                    <div className="max-w-lg">
                      <div className="flex items-baseline gap-3 text-xs text-[#A6A29A]">
                        <span className="font-mono text-[#C89B4D] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{servico.categoria}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{servico.duracao_min} min</span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-semibold text-[#F5F3EF]">
                        {servico.nome}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#A6A29A]">
                        {servico.descricao}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end sm:gap-2">
                      <span className="font-mono text-lg font-medium text-[#F5F3EF] tabular-nums">
                        {formatBRL(Number(servico.preco))}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectService(servico.id)}
                        className="text-xs font-medium text-[#C89B4D] underline-offset-4 transition-colors hover:text-[#D6AC63] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Agendar este
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section id="barbeiros" className="border-t border-white/8 bg-[#121212] py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-[#C89B4D]">02. Bancada</p>
              <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#F5F3EF] sm:text-5xl">
                Nossos barbeiros
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#A6A29A]">
              Escolha o profissional de sua preferência diretamente no agendamento. Todos atendem
              avulso e assinantes do clube.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
            {barbeiros.map((barbeiro) => (
              <article
                key={barbeiro.id}
                className="flex flex-col border border-white/8 bg-[#171717] transition-colors hover:border-[#C89B4D]/40"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0D0D0D]">
                  <img
                    src={barbeiro.foto_url}
                    alt={`Retrato editorial do barbeiro ${barbeiro.nome}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#171717] to-transparent"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-xs text-[#C89B4D]">{barbeiro.especialidade}</p>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#F5F3EF]">
                    {barbeiro.nome}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#A6A29A]">
                    {barbeiro.bio}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-4">
                    <span className="font-mono text-xs text-[#A6A29A] tabular-nums">
                      {barbeiro.horario_inicio}–{barbeiro.horario_fim}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectBarber(barbeiro.id)}
                      className="text-xs font-semibold text-[#C89B4D] transition-colors hover:text-[#D6AC63] whitespace-nowrap cursor-pointer"
                    >
                      Reservar horário
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
