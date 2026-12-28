import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import type { AdminProDashboard as DashboardData, Servico } from '../types';
import { apiFetch, formatBRL, formatDateBR } from '../utils/format';

Chart.register(
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

interface AdminProDashboardProps {
  token: string;
  servicos: Servico[];
  onCatalogUpdated: () => void;
}

export function AdminProDashboard({
  token,
  servicos,
  onCatalogUpdated,
}: AdminProDashboardProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'visao' | 'assinaturas' | 'gestao'>('visao');

  // New barber form
  const [barberNome, setBarberNome] = useState('');
  const [barberEsp, setBarberEsp] = useState('');
  const [barberBio, setBarberBio] = useState('');
  const [savingBarber, setSavingBarber] = useState(false);

  // Price editing state
  const [editingPrices, setEditingPrices] = useState<Record<number, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const revenueCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const plansCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barbersCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<DashboardData>('/api/admin-pro/dashboard', {}, token);
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar painel do proprietário.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [token]);

  // Render Chart.js visualizations
  useEffect(() => {
    if (!data || tab !== 'visao') return;

    const instances: Chart[] = [];

    if (revenueCanvasRef.current) {
      instances.push(
        new Chart(revenueCanvasRef.current, {
          type: 'bar',
          data: {
            labels: data.evolucaoMensal.map((m) => m.mes_label),
            datasets: [
              {
                label: 'Receita Avulsa (R$)',
                data: data.evolucaoMensal.map((m) => m.receita_avulsa),
                backgroundColor: '#3A3630',
                borderRadius: 2,
              },
              {
                label: 'Assinaturas / Clube (R$)',
                data: data.evolucaoMensal.map((m) => m.receita_assinaturas),
                backgroundColor: '#C89B4D',
                borderRadius: 2,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'top',
                align: 'end',
                labels: {
                  color: '#D6D2CA',
                  boxWidth: 12,
                  font: { size: 11 },
                },
              },
              tooltip: {
                backgroundColor: '#111111',
                borderColor: '#C89B4D',
                borderWidth: 1,
                titleColor: '#F5F3EF',
                bodyColor: '#D6D2CA',
              },
            },
            scales: {
              x: {
                stacked: true,
                ticks: { color: '#A6A29A', font: { size: 11 } },
                grid: { color: 'rgba(255,255,255,0.04)' },
              },
              y: {
                stacked: true,
                ticks: {
                  color: '#A6A29A',
                  font: { size: 11 },
                  callback: (v) => `R$ ${Number(v).toLocaleString('pt-BR')}`,
                },
                grid: { color: 'rgba(255,255,255,0.06)' },
              },
            },
          },
        })
      );
    }

    if (plansCanvasRef.current) {
      const grouped = data.distribuicaoPlanos.reduce<Record<string, number>>((acc, item) => {
        const key = `Plano ${item.tier}`;
        acc[key] = (acc[key] ?? 0) + Number(item.assinantes);
        return acc;
      }, {});
      const labels = Object.keys(grouped);
      const values = Object.values(grouped);

      instances.push(
        new Chart(plansCanvasRef.current, {
          type: 'doughnut',
          data: {
            labels,
            datasets: [
              {
                data: values,
                backgroundColor: ['#5D5850', '#9D978E', '#C89B4D'],
                borderColor: '#141414',
                borderWidth: 2,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  color: '#D6D2CA',
                  boxWidth: 12,
                  padding: 16,
                  font: { size: 12 },
                },
              },
            },
          },
        })
      );
    }

    if (barbersCanvasRef.current) {
      instances.push(
        new Chart(barbersCanvasRef.current, {
          type: 'bar',
          data: {
            labels: data.desempenhoBarbeiros.map((b) => b.nome),
            datasets: [
              {
                label: 'Atendimentos registrados',
                data: data.desempenhoBarbeiros.map((b) => Number(b.atendimentos_total)),
                backgroundColor: '#C89B4D',
                borderRadius: 2,
              },
            ],
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
            },
            scales: {
              x: {
                ticks: { color: '#A6A29A', stepSize: 1 },
                grid: { color: 'rgba(255,255,255,0.06)' },
              },
              y: {
                ticks: { color: '#F5F3EF', font: { size: 12 } },
                grid: { display: false },
              },
            },
          },
        })
      );
    }

    return () => {
      for (const chart of instances) {
        chart.destroy();
      }
    };
  }, [data, tab]);

  const handleCreateBarber = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBarber(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      await apiFetch(
        '/api/admin-pro/barbeiros',
        {
          method: 'POST',
          body: JSON.stringify({
            nome: barberNome,
            especialidade: barberEsp,
            bio: barberBio,
          }),
        },
        token
      );
      setBarberNome('');
      setBarberEsp('');
      setBarberBio('');
      setSavedNotice('Barbeiro adicionado com sucesso.');
      onCatalogUpdated();
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao cadastrar barbeiro.');
    } finally {
      setSavingBarber(false);
    }
  };

  const handleUpdatePrice = async (servico: Servico) => {
    const raw = editingPrices[servico.id];
    const parsed = Number(raw);
    if (Number.isNaN(parsed) || parsed < 0) return;

    setSavedNotice(null);
    try {
      await apiFetch(
        `/api/admin-pro/servicos/${servico.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ preco: parsed }),
        },
        token
      );
      setSavedNotice(`Preço de "${servico.nome}" atualizado.`);
      onCatalogUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar serviço.');
    }
  };

  const handleSubscriptionStatus = async (
    id: number,
    status: 'Ativa' | 'Pendente' | 'Cancelada'
  ) => {
    try {
      await apiFetch(
        `/api/admin-pro/assinaturas/${id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token
      );
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar assinatura.');
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#C89B4D]">Painel AdminPro · Proprietário</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-[#F5F3EF]">
            Gestão Financeira e Estratégica
          </h1>
          <p className="mt-1 text-sm text-[#A6A29A]">
            Visão exclusiva de faturamento recorrente (MRR), produtividade e configurações do catálogo.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-sm border border-white/10 bg-[#151515] p-1">
          {(
            [
              { id: 'visao', label: 'Indicadores & Gráficos' },
              { id: 'assinaturas', label: 'Assinaturas (Financeiro)' },
              { id: 'gestao', label: 'Equipe & Preços' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-[#C89B4D] text-[#0D0D0D]'
                  : 'text-[#A6A29A] hover:text-[#F5F3EF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="mt-6 border border-red-500/40 bg-red-950/35 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div className="mt-6 border border-[#C89B4D]/45 bg-[#1C1812] p-3.5 text-sm text-[#F5F3EF]">
          {savedNotice}
        </div>
      )}

      {loading && !data ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse border border-white/8 bg-[#151515]" />
          ))}
        </div>
      ) : data && tab === 'visao' ? (
        <div className="mt-8 space-y-8">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-white/10 bg-[#141414] p-5">
              <p className="text-xs text-[#A6A29A]">MRR (Clube Mensal)</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#C89B4D] tabular-nums">
                {formatBRL(data.kpis.mrr)}
              </p>
              <p className="mt-1 text-xs text-[#8C8881] tabular-nums">
                {data.kpis.assinantesAtivos} assinantes ativos
              </p>
            </div>
            <div className="border border-white/10 bg-[#141414] p-5">
              <p className="text-xs text-[#A6A29A]">Receita Avulsa Registrada</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#F5F3EF] tabular-nums">
                {formatBRL(data.kpis.receitaAvulsaMes)}
              </p>
              <p className="mt-1 text-xs text-[#8C8881] tabular-nums">
                Ticket médio {formatBRL(data.kpis.ticketMedio)}
              </p>
            </div>
            <div className="border border-white/10 bg-[#141414] p-5">
              <p className="text-xs text-[#A6A29A]">Receita Combinada</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#F5F3EF] tabular-nums">
                {formatBRL(data.kpis.receitaTotalMes)}
              </p>
              <p className="mt-1 text-xs text-[#8C8881]">Assinaturas + avulsos ativos</p>
            </div>
            <div className="border border-white/10 bg-[#141414] p-5">
              <p className="text-xs text-[#A6A29A]">Atendimentos na Agenda</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#F5F3EF] tabular-nums">
                {data.kpis.atendimentosMes}
              </p>
              <p className="mt-1 text-xs text-[#8C8881] tabular-nums">
                {data.kpis.taxaCoberturaPlano}% cobertos pelo clube
              </p>
            </div>
          </div>

          {/* Chart.js visualizations */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="border border-white/10 bg-[#141414] p-6 lg:col-span-8">
              <h2 className="text-base font-semibold text-[#F5F3EF]">
                Evolução de Faturamento (6 meses)
              </h2>
              <p className="mt-0.5 text-xs text-[#A6A29A]">
                Comparativo mensal entre receita avulsa e recorrência do clube (Chart.js).
              </p>
              <div className="mt-5 h-72 w-full">
                <canvas ref={revenueCanvasRef} aria-label="Gráfico de evolução de faturamento" />
              </div>
            </div>

            <div className="border border-white/10 bg-[#141414] p-6 lg:col-span-4">
              <h2 className="text-base font-semibold text-[#F5F3EF]">Assinantes por Nível</h2>
              <p className="mt-0.5 text-xs text-[#A6A29A]">
                Distribuição entre planos White, Silver e Black.
              </p>
              <div className="mt-5 h-72 w-full">
                <canvas ref={plansCanvasRef} aria-label="Gráfico de assinantes por nível" />
              </div>
            </div>
          </div>

          <div className="border border-white/10 bg-[#141414] p-6">
            <h2 className="text-base font-semibold text-[#F5F3EF]">Desempenho por Barbeiro</h2>
            <p className="mt-0.5 text-xs text-[#A6A29A]">
              Volume total de atendimentos registrados na agenda atual.
            </p>
            <div className="mt-5 h-56 w-full">
              <canvas ref={barbersCanvasRef} aria-label="Gráfico de desempenho por barbeiro" />
            </div>
          </div>
        </div>
      ) : data && tab === 'assinaturas' ? (
        <div className="mt-8 overflow-x-auto border border-white/10 bg-[#141414]">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-white/10 bg-[#1A1A1A] text-xs font-medium text-[#A6A29A]">
              <tr>
                <th className="px-5 py-3.5">Cliente (A–Z)</th>
                <th className="px-5 py-3.5">Plano</th>
                <th className="px-5 py-3.5 text-right">Mensalidade</th>
                <th className="px-5 py-3.5">Início</th>
                <th className="px-5 py-3.5">Renovação</th>
                <th className="px-5 py-3.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {data.assinaturas.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-white/[0.025]">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-[#F5F3EF]">{row.cliente_nome}</p>
                    <p className="text-xs text-[#8C8881]">{row.cliente_email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-[#D6D2CA]">{row.plano_nome}</td>
                  <td className="px-5 py-3.5 text-right font-mono text-[#C89B4D] tabular-nums">
                    {formatBRL(Number(row.valor_mensal))}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-[#A6A29A] tabular-nums">
                    {formatDateBR(row.data_inicio)}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-[#A6A29A] tabular-nums">
                    {formatDateBR(row.data_renovacao)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <select
                      aria-label={`Status da assinatura de ${row.cliente_nome}`}
                      value={row.status}
                      onChange={(e) =>
                        handleSubscriptionStatus(
                          row.id,
                          e.target.value as 'Ativa' | 'Pendente' | 'Cancelada'
                        )
                      }
                      className="h-8 rounded-sm border border-white/15 bg-[#0D0D0D] px-2 text-xs text-[#F5F3EF]"
                    >
                      <option value="Ativa">Ativa</option>
                      <option value="Pendente">Pendente</option>
                      <option value="Cancelada">Cancelada</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'gestao' ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="border border-white/10 bg-[#141414] p-6 lg:col-span-5">
            <h2 className="text-base font-semibold text-[#F5F3EF]">Cadastrar novo barbeiro</h2>
            <p className="mt-1 text-xs text-[#A6A29A]">
              O profissional aparece imediatamente na vitrine e no agendamento online.
            </p>
            <form onSubmit={handleCreateBarber} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-b-name" className="mb-1 block text-xs text-[#D6D2CA]">
                  Nome
                </label>
                <input
                  id="new-b-name"
                  required
                  value={barberNome}
                  onChange={(e) => setBarberNome(e.target.value)}
                  placeholder="Ex.: Marcelo Tavares"
                  className="h-10 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF]"
                />
              </div>
              <div>
                <label htmlFor="new-b-esp" className="mb-1 block text-xs text-[#D6D2CA]">
                  Especialidade
                </label>
                <input
                  id="new-b-esp"
                  required
                  value={barberEsp}
                  onChange={(e) => setBarberEsp(e.target.value)}
                  placeholder="Ex.: Tesoura & Barba Clássica"
                  className="h-10 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF]"
                />
              </div>
              <div>
                <label htmlFor="new-b-bio" className="mb-1 block text-xs text-[#D6D2CA]">
                  Apresentação
                </label>
                <textarea
                  id="new-b-bio"
                  rows={3}
                  value={barberBio}
                  onChange={(e) => setBarberBio(e.target.value)}
                  placeholder="Experiência e estilo de atendimento..."
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] p-3 text-sm text-[#F5F3EF]"
                />
              </div>
              <button
                type="submit"
                disabled={savingBarber}
                className="flex h-10 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-xs font-semibold text-[#0D0D0D] hover:bg-[#D6AC63] disabled:opacity-50 cursor-pointer"
              >
                {savingBarber ? 'Salvando...' : 'Adicionar barbeiro'}
              </button>
            </form>
          </div>

          <div className="border border-white/10 bg-[#141414] lg:col-span-7">
            <div className="border-b border-white/8 px-6 py-4">
              <h2 className="text-base font-semibold text-[#F5F3EF]">Tabela de preços avulsos</h2>
            </div>
            <div className="divide-y divide-white/8">
              {servicos.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F5F3EF]">{s.nome}</p>
                    <p className="text-xs text-[#8C8881]">
                      {s.categoria} · {s.duracao_min} min
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      aria-label={`Preço de ${s.nome}`}
                      value={editingPrices[s.id] ?? String(s.preco)}
                      onChange={(e) =>
                        setEditingPrices((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                      className="h-9 w-24 rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 text-right font-mono text-xs text-[#F5F3EF] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdatePrice(s)}
                      className="h-9 rounded-sm border border-[#C89B4D]/55 px-3 text-xs font-medium text-[#C89B4D] hover:bg-[#C89B4D] hover:text-[#0D0D0D] transition-colors cursor-pointer"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
