import { useEffect, useState } from 'react';
import type { Agendamento, AssinaturaAtiva, AuthUser } from '../types';
import { apiFetch, formatBRL, formatDateBR } from '../utils/format';

interface ClientPortalProps {
  user: AuthUser;
  token: string;
  assinaturaAtiva: AssinaturaAtiva | null;
  onSubscriptionChanged: (sub: AssinaturaAtiva | null) => void;
  onGoBook: () => void;
  onGoPlans: () => void;
}

interface ResumoResponse {
  assinaturaAtiva: AssinaturaAtiva | null;
  agendamentos: Agendamento[];
}

export function ClientPortal({
  user,
  token,
  assinaturaAtiva,
  onSubscriptionChanged,
  onGoBook,
  onGoPlans,
}: ClientPortalProps) {
  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadResumo = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ResumoResponse>('/api/cliente/resumo', {}, token);
      onSubscriptionChanged(res.assinaturaAtiva);
      setAgendamentos(res.agendamentos);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar seus dados.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadResumo();
  }, [token]);

  const handleCancelBooking = async (id: number) => {
    try {
      await apiFetch(`/api/cliente/agendamentos/${id}/cancelar`, { method: 'PATCH' }, token);
      await loadResumo();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao cancelar agendamento.');
    }
  };

  const handleCancelSub = async () => {
    try {
      await apiFetch('/api/cliente/assinatura', { method: 'DELETE' }, token);
      onSubscriptionChanged(null);
      await loadResumo();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao cancelar assinatura.');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#C89B4D]">Área do Cliente</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-[#F5F3EF]">
            Olá, {user.nome}
          </h1>
          <p className="mt-1 text-sm text-[#A6A29A]">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onGoPlans}
            className="inline-flex h-10 items-center justify-center rounded-sm border border-white/15 px-5 text-xs font-medium text-[#F5F3EF] transition-colors hover:border-[#C89B4D] hover:text-[#C89B4D] whitespace-nowrap cursor-pointer"
          >
            Ver planos
          </button>
          <button
            type="button"
            onClick={onGoBook}
            className="inline-flex h-10 items-center justify-center rounded-sm bg-[#C89B4D] px-5 text-xs font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] whitespace-nowrap cursor-pointer"
          >
            Agendar corte
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-6 border border-red-500/40 bg-red-950/35 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Subscription Status */}
        <div className="lg:col-span-5">
          <div className="border border-white/10 bg-[#151515] p-6">
            <p className="text-xs font-medium text-[#C89B4D]">Assinatura do Clube</p>
            {assinaturaAtiva ? (
              <>
                <h2 className="mt-2 font-display text-3xl font-semibold text-[#F5F3EF]">
                  {assinaturaAtiva.plano_nome}
                </h2>
                <p className="mt-1 font-mono text-lg text-[#C89B4D] tabular-nums">
                  {formatBRL(assinaturaAtiva.valor_mensal)} / mês
                </p>

                <dl className="mt-6 divide-y divide-white/8 border-y border-white/8 text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#A6A29A]">Status</dt>
                    <dd className="font-medium text-emerald-400">{assinaturaAtiva.status}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#A6A29A]">Dias cobertos</dt>
                    <dd className="text-[#F5F3EF]">{assinaturaAtiva.dias_label}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#A6A29A]">Sobrancelha</dt>
                    <dd className="text-[#F5F3EF]">
                      {assinaturaAtiva.desconto_sobrancelha === 100
                        ? 'Grátis'
                        : assinaturaAtiva.desconto_sobrancelha > 0
                        ? `${assinaturaAtiva.desconto_sobrancelha}% de desconto`
                        : 'Não incluída'}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#A6A29A]">Extras e produtos</dt>
                    <dd className="text-[#F5F3EF] tabular-nums">
                      {assinaturaAtiva.desconto_extras}% de desconto
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#A6A29A]">Próxima renovação</dt>
                    <dd className="font-mono text-[#F5F3EF] tabular-nums">
                      {formatDateBR(assinaturaAtiva.data_renovacao)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onGoPlans}
                    className="h-10 flex-1 rounded-sm border border-[#C89B4D]/50 text-xs font-medium text-[#C89B4D] hover:bg-[#C89B4D] hover:text-[#0D0D0D] transition-colors cursor-pointer"
                  >
                    Trocar plano
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelSub}
                    className="h-10 rounded-sm border border-white/12 px-4 text-xs text-[#A6A29A] hover:border-red-500/50 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-3">
                <p className="text-sm leading-relaxed text-[#A6A29A]">
                  Você ainda não possui um plano mensal ativo. Assine o Clube Irmãos Dias para
                  garantir cortes ilimitados e descontos exclusivos.
                </p>
                <button
                  type="button"
                  onClick={onGoPlans}
                  className="mt-5 flex h-11 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-xs font-semibold text-[#0D0D0D] hover:bg-[#D6AC63] transition-colors cursor-pointer"
                >
                  Conhecer planos mensais
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Appointment History */}
        <div className="lg:col-span-7">
          <div className="border border-white/10 bg-[#151515]">
            <div className="border-b border-white/8 px-6 py-4">
              <h2 className="text-base font-semibold text-[#F5F3EF]">Meus agendamentos</h2>
            </div>

            {loading ? (
              <div className="space-y-3 p-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 animate-pulse bg-[#1E1E1E]" />
                ))}
              </div>
            ) : agendamentos.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-[#A6A29A]">
                  Você ainda não realizou nenhum agendamento pela sua conta.
                </p>
                <button
                  type="button"
                  onClick={onGoBook}
                  className="mt-4 inline-flex h-10 items-center justify-center rounded-sm bg-[#C89B4D] px-5 text-xs font-semibold text-[#0D0D0D] cursor-pointer"
                >
                  Agendar primeiro corte
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/8">
                {agendamentos.map((ag) => (
                  <div
                    key={ag.id}
                    className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#F5F3EF]">
                        {ag.servico_nome} · {ag.barbeiro_nome}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[#A6A29A] tabular-nums">
                        {formatDateBR(ag.data)} às {ag.horario} ·{' '}
                        {ag.coberto_pelo_plano && ag.valor_final === 0
                          ? 'Incluso no plano'
                          : formatBRL(ag.valor_final)}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span
                        className={`text-xs font-medium ${
                          ag.status === 'Confirmado'
                            ? 'text-[#C89B4D]'
                            : ag.status === 'Concluido'
                            ? 'text-emerald-400'
                            : 'text-[#8C8881]'
                        }`}
                      >
                        {ag.status === 'Concluido' ? 'Concluído' : ag.status}
                      </span>
                      {ag.status === 'Confirmado' && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(ag.id)}
                          className="text-xs text-[#A6A29A] hover:text-red-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
