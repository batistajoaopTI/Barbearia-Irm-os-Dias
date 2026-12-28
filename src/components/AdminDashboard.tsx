import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Barbeiro, PlanoAtivoAdminRow } from '../types';
import { apiFetch, formatDateBR } from '../utils/format';

interface AdminAgendaRow {
  id: number;
  cliente_nome: string;
  cliente_telefone: string;
  barbeiro_id: number;
  barbeiro_nome: string;
  servico_nome: string;
  data: string;
  horario: string;
  duracao_min: number;
  coberto_pelo_plano: boolean;
  plano_utilizado: string | null;
  status: 'Confirmado' | 'Concluido' | 'Cancelado';
  observacoes: string;
}

interface AdminDashboardProps {
  token: string;
  barbeiros: Barbeiro[];
}

export function AdminDashboard({ token, barbeiros }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'planos' | 'agenda'>('planos');
  const [planosAtivos, setPlanosAtivos] = useState<PlanoAtivoAdminRow[]>([]);
  const [agenda, setAgenda] = useState<AdminAgendaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'Todos' | 'White' | 'Silver' | 'Black'>('Todos');
  const [agendaData, setAgendaData] = useState('');
  const [agendaBarbeiro, setAgendaBarbeiro] = useState('');

  const loadPlanosAtivos = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await apiFetch<PlanoAtivoAdminRow[]>('/api/admin/planos-ativos', {}, token);
      setPlanosAtivos(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar planos ativos.');
    } finally {
      setLoading(false);
    }
  };

  const loadAgenda = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (agendaData) params.set('data', agendaData);
      if (agendaBarbeiro) params.set('barbeiroId', agendaBarbeiro);
      const rows = await apiFetch<AdminAgendaRow[]>(
        `/api/admin/agenda?${params.toString()}`,
        {},
        token
      );
      setAgenda(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar agenda.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'planos') {
      void loadPlanosAtivos();
    } else {
      void loadAgenda();
    }
  }, [activeTab, agendaData, agendaBarbeiro, token]);

  const handleStatusChange = async (id: number, status: 'Confirmado' | 'Concluido' | 'Cancelado') => {
    try {
      await apiFetch(
        `/api/admin/agendamentos/${id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token
      );
      await loadAgenda();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível atualizar status.');
    }
  };

  const filteredPlanos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return planosAtivos.filter((row) => {
      const matchTier = tierFilter === 'Todos' || row.plano_tier === tierFilter;
      const matchSearch =
        !q ||
        row.cliente_nome.toLowerCase().includes(q) ||
        row.plano_nome.toLowerCase().includes(q) ||
        row.cliente_telefone.toLowerCase().includes(q);
      return matchTier && matchSearch;
    });
  }, [planosAtivos, search, tierFilter]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#C89B4D]">Painel Admin · Barbeiros e Atendentes</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-[#F5F3EF]">
            Operação Diária
          </h1>
          <p className="mt-1 text-sm text-[#A6A29A]">
            Consulta de assinantes ativos em ordem alfabética e gestão de horários da bancada.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-sm border border-white/10 bg-[#151515] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('planos')}
            className={`rounded-sm px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'planos'
                ? 'bg-[#C89B4D] text-[#0D0D0D]'
                : 'text-[#A6A29A] hover:text-[#F5F3EF]'
            }`}
          >
            Planos Ativos ({planosAtivos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('agenda')}
            className={`rounded-sm px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'agenda'
                ? 'bg-[#C89B4D] text-[#0D0D0D]'
                : 'text-[#A6A29A] hover:text-[#F5F3EF]'
            }`}
          >
            Agenda da Equipe
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-6 border border-red-500/40 bg-red-950/35 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {activeTab === 'planos' && (
        <div className="mt-8">
          <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A29A]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente ou plano..."
                className="h-10 w-full rounded-sm border border-white/15 bg-[#141414] pl-9 pr-3 text-sm text-[#F5F3EF] placeholder:text-[#66625B]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['Todos', 'White', 'Silver', 'Black'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    tierFilter === tier
                      ? 'border-[#C89B4D] bg-[#C89B4D]/15 text-[#C89B4D]'
                      : 'border-white/10 bg-[#151515] text-[#A6A29A] hover:text-[#F5F3EF]'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-white/10 bg-[#141414]">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 bg-[#1A1A1A] text-xs font-medium text-[#A6A29A]">
                <tr>
                  <th className="px-5 py-3.5">Cliente (A–Z)</th>
                  <th className="px-5 py-3.5">Telefone</th>
                  <th className="px-5 py-3.5">Plano Ativo</th>
                  <th className="px-5 py-3.5">Dias Permitidos</th>
                  <th className="px-5 py-3.5">Sobrancelha</th>
                  <th className="px-5 py-3.5 text-right">Renovação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-5 py-3">
                        <div className="h-5 animate-pulse bg-[#1F1F1F]" />
                      </td>
                    </tr>
                  ))
                ) : filteredPlanos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-[#A6A29A]">
                      Nenhum cliente encontrado com os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  filteredPlanos.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 font-medium text-[#F5F3EF]">
                        {row.cliente_nome}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#A6A29A] tabular-nums">
                        {row.cliente_telefone}
                      </td>
                      <td className="px-5 py-3.5 text-[#D6D2CA]">{row.plano_nome}</td>
                      <td className="px-5 py-3.5 text-xs text-[#A6A29A]">{row.dias_label}</td>
                      <td className="px-5 py-3.5 text-xs text-[#D6D2CA]">
                        {row.desconto_sobrancelha === 100
                          ? 'Grátis'
                          : row.desconto_sobrancelha > 0
                          ? `${row.desconto_sobrancelha}% desc.`
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-[#A6A29A] tabular-nums">
                        {formatDateBR(row.data_renovacao)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[#88847C]">
            Consulta ordenada em SQL por nome do cliente (ORDER BY Nome ASC). Dados financeiros
            globais restritos ao perfil AdminPro.
          </p>
        </div>
      )}

      {activeTab === 'agenda' && (
        <div className="mt-8">
          <div className="mb-5 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="filtro-data" className="mb-1 block text-xs text-[#A6A29A]">
                Filtrar por data
              </label>
              <input
                id="filtro-data"
                type="date"
                value={agendaData}
                onChange={(e) => setAgendaData(e.target.value)}
                className="h-10 rounded-sm border border-white/15 bg-[#141414] px-3 font-mono text-xs text-[#F5F3EF] scheme-dark"
              />
            </div>

            <div>
              <label htmlFor="filtro-barbeiro" className="mb-1 block text-xs text-[#A6A29A]">
                Filtrar por barbeiro
              </label>
              <select
                id="filtro-barbeiro"
                value={agendaBarbeiro}
                onChange={(e) => setAgendaBarbeiro(e.target.value)}
                className="h-10 rounded-sm border border-white/15 bg-[#141414] px-3 text-xs text-[#F5F3EF]"
              >
                <option value="">Todos os barbeiros</option>
                {barbeiros.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
            </div>

            {(agendaData || agendaBarbeiro) && (
              <button
                type="button"
                onClick={() => {
                  setAgendaData('');
                  setAgendaBarbeiro('');
                }}
                className="h-10 px-3 text-xs text-[#C89B4D] hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-white/10 bg-[#141414]">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-white/10 bg-[#1A1A1A] text-xs font-medium text-[#A6A29A]">
                <tr>
                  <th className="px-5 py-3.5">Data / Hora</th>
                  <th className="px-5 py-3.5">Cliente</th>
                  <th className="px-5 py-3.5">Barbeiro</th>
                  <th className="px-5 py-3.5">Serviço</th>
                  <th className="px-5 py-3.5">Modalidade</th>
                  <th className="px-5 py-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-5 py-3">
                        <div className="h-5 animate-pulse bg-[#1F1F1F]" />
                      </td>
                    </tr>
                  ))
                ) : agenda.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-[#A6A29A]">
                      Nenhum agendamento encontrado para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  agenda.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 font-mono text-xs text-[#F5F3EF] tabular-nums">
                        {formatDateBR(item.data)} · {item.horario}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#F5F3EF]">{item.cliente_nome}</p>
                        <p className="font-mono text-xs text-[#88847C] tabular-nums">
                          {item.cliente_telefone}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-[#D6D2CA]">{item.barbeiro_nome}</td>
                      <td className="px-5 py-3.5 text-[#D6D2CA]">{item.servico_nome}</td>
                      <td className="px-5 py-3.5 text-xs text-[#A6A29A]">
                        {item.plano_utilizado ? item.plano_utilizado : 'Avulso'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <select
                          aria-label={`Status do agendamento de ${item.cliente_nome}`}
                          value={item.status}
                          onChange={(e) =>
                            handleStatusChange(
                              item.id,
                              e.target.value as 'Confirmado' | 'Concluido' | 'Cancelado'
                            )
                          }
                          className="h-8 rounded-sm border border-white/15 bg-[#0D0D0D] px-2 text-xs text-[#F5F3EF]"
                        >
                          <option value="Confirmado">Confirmado</option>
                          <option value="Concluido">Concluído</option>
                          <option value="Cancelado">Cancelado</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
