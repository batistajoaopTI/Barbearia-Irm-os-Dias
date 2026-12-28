import { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, AlertCircle } from 'lucide-react';
import type {
  AssinaturaAtiva,
  AuthUser,
  Barbeiro,
  DisponibilidadeSlot,
  Servico,
} from '../types';
import {
  apiFetch,
  formatBRL,
  formatDateBR,
  getNextOpenDateISO,
  getWeekdayNameBR,
} from '../utils/format';

interface BookingSectionProps {
  barbeiros: Barbeiro[];
  servicos: Servico[];
  user: AuthUser | null;
  token: string | null;
  assinaturaAtiva: AssinaturaAtiva | null;
  preselectedBarberId: number | null;
  preselectedServiceId: number | null;
  onBookingCreated: () => void;
  onRequireAuth: () => void;
}

interface DisponibilidadeResponse {
  fechado: boolean;
  motivo?: string;
  diaSemana: string;
  diaNumero: number;
  slots: DisponibilidadeSlot[];
}

interface BookingResult {
  id: number;
  barbeiro_nome: string;
  servico_nome: string;
  data: string;
  horario: string;
  duracao_min: number;
  valor_original: number;
  desconto_aplicado: number;
  valor_final: number;
  coberto_pelo_plano: boolean;
  plano_utilizado: string | null;
}

export function BookingSection({
  barbeiros,
  servicos,
  user,
  token,
  assinaturaAtiva,
  preselectedBarberId,
  preselectedServiceId,
  onBookingCreated,
  onRequireAuth,
}: BookingSectionProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [barbeiroId, setBarbeiroId] = useState<number | null>(preselectedBarberId);
  const [servicoId, setServicoId] = useState<number | null>(preselectedServiceId);
  const [data, setData] = useState<string>(() => getNextOpenDateISO('2026-12-28'));
  const [horario, setHorario] = useState<string>('');
  const [slots, setSlots] = useState<DisponibilidadeSlot[]>([]);
  const [diaFechado, setDiaFechado] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [clienteNome, setClienteNome] = useState(user?.nome ?? '');
  const [clienteTelefone, setClienteTelefone] = useState(user?.telefone ?? '');
  const [observacoes, setObservacoes] = useState('');
  const [usarPlano, setUsarPlano] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<BookingResult | null>(null);

  useEffect(() => {
    if (user) {
      setClienteNome((prev) => prev || user.nome);
      setClienteTelefone((prev) => prev || user.telefone);
    }
  }, [user]);

  useEffect(() => {
    if (preselectedBarberId) {
      setBarbeiroId(preselectedBarberId);
      setConfirmed(null);
      if (servicoId) setStep(3);
      else setStep(2);
    }
  }, [preselectedBarberId]);

  useEffect(() => {
    if (preselectedServiceId) {
      setServicoId(preselectedServiceId);
      setConfirmed(null);
      if (barbeiroId) setStep(3);
      else setStep(1);
    }
  }, [preselectedServiceId]);

  // Fetch live availability from backend when barber, service, or date changes
  useEffect(() => {
    if (!barbeiroId || !data) return;
    let cancelled = false;

    const loadSlots = async () => {
      setLoadingSlots(true);
      setDiaFechado(null);
      setHorario('');
      try {
        const res = await apiFetch<DisponibilidadeResponse>(
          `/api/public/disponibilidade?barbeiroId=${barbeiroId}&data=${encodeURIComponent(
            data
          )}&servicoId=${servicoId ?? ''}`
        );
        if (cancelled) return;
        if (res.fechado) {
          setDiaFechado(res.motivo ?? 'Barbearia fechada neste dia.');
          setSlots([]);
        } else {
          setSlots(res.slots);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Erro ao consultar horários.');
          setSlots([]);
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    };

    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [barbeiroId, servicoId, data]);

  const selectedBarber = useMemo(
    () => barbeiros.find((b) => b.id === barbeiroId) ?? null,
    [barbeiros, barbeiroId]
  );
  const selectedService = useMemo(
    () => servicos.find((s) => s.id === servicoId) ?? null,
    [servicos, servicoId]
  );

  const weekdayInfo = getWeekdayNameBR(data);

  // Preview subscription rule eligibility on client (authoritative check runs on server!)
  const planPreview = useMemo(() => {
    if (!assinaturaAtiva || !selectedService) return null;
    const diaPermitido = assinaturaAtiva.dias_permitidos.includes(weekdayInfo.number);
    const isSobrancelha = selectedService.nome.toLowerCase().includes('sobrancelha');

    if (selectedService.categoria === 'Cabelo' && assinaturaAtiva.inclui_cabelo) {
      return diaPermitido
        ? { covered: true, blocked: false, message: `Coberto pelo ${assinaturaAtiva.plano_nome} (${weekdayInfo.name})`, estimatedPrice: 0 }
        : {
            covered: false,
            blocked: true,
            message: `Seu ${assinaturaAtiva.plano_nome} vale apenas de ${assinaturaAtiva.dias_label.toLowerCase()}. ${weekdayInfo.name} não é permitida pelo plano.`,
            estimatedPrice: selectedService.preco,
          };
    }

    if (selectedService.categoria === 'Barba' && assinaturaAtiva.inclui_barba) {
      return diaPermitido
        ? { covered: true, blocked: false, message: `Coberto pelo ${assinaturaAtiva.plano_nome} (${weekdayInfo.name})`, estimatedPrice: 0 }
        : {
            covered: false,
            blocked: true,
            message: `Seu ${assinaturaAtiva.plano_nome} vale apenas de ${assinaturaAtiva.dias_label.toLowerCase()}. ${weekdayInfo.name} não é permitida pelo plano.`,
            estimatedPrice: selectedService.preco,
          };
    }

    if (selectedService.categoria === 'Combo' && assinaturaAtiva.inclui_cabelo && assinaturaAtiva.inclui_barba) {
      return diaPermitido
        ? { covered: true, blocked: false, message: `Coberto pelo ${assinaturaAtiva.plano_nome}`, estimatedPrice: 0 }
        : {
            covered: false,
            blocked: true,
            message: `Seu ${assinaturaAtiva.plano_nome} vale apenas de ${assinaturaAtiva.dias_label.toLowerCase()}.`,
            estimatedPrice: selectedService.preco,
          };
    }

    if (selectedService.categoria === 'Extra' && isSobrancelha && assinaturaAtiva.desconto_sobrancelha > 0) {
      const discount = (selectedService.preco * assinaturaAtiva.desconto_sobrancelha) / 100;
      return {
        covered: assinaturaAtiva.desconto_sobrancelha === 100,
        blocked: false,
        message:
          assinaturaAtiva.desconto_sobrancelha === 100
            ? `Sobrancelha grátis pelo ${assinaturaAtiva.plano_nome}`
            : `${assinaturaAtiva.desconto_sobrancelha}% de desconto na sobrancelha`,
        estimatedPrice: Math.max(0, selectedService.preco - discount),
      };
    }

    if (selectedService.categoria === 'Extra' && assinaturaAtiva.desconto_extras > 0) {
      const discount = (selectedService.preco * assinaturaAtiva.desconto_extras) / 100;
      return {
        covered: false,
        blocked: false,
        message: `${assinaturaAtiva.desconto_extras}% de desconto pelo ${assinaturaAtiva.plano_nome}`,
        estimatedPrice: Math.max(0, selectedService.preco - discount),
      };
    }

    return null;
  }, [assinaturaAtiva, selectedService, weekdayInfo]);

  const handleConfirm = async () => {
    setErrorMsg(null);
    if (!barbeiroId || !servicoId || !data || !horario) {
      setErrorMsg('Complete todos os passos antes de confirmar.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<BookingResult>(
        '/api/agendamentos',
        {
          method: 'POST',
          body: JSON.stringify({
            barbeiroId,
            servicoId,
            data,
            horario,
            clienteNome,
            clienteTelefone,
            observacoes,
            usarPlano: assinaturaAtiva ? usarPlano : false,
          }),
        },
        token
      );
      setConfirmed(res);
      onBookingCreated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível confirmar o agendamento.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetWizard = () => {
    setConfirmed(null);
    setErrorMsg(null);
    setHorario('');
    setStep(1);
    setObservacoes('');
  };

  const stepsMeta = [
    { num: 1 as const, label: 'Barbeiro' },
    { num: 2 as const, label: 'Serviço' },
    { num: 3 as const, label: 'Data e horário' },
    { num: 4 as const, label: 'Confirmação' },
  ];

  return (
    <section id="agendar" className="border-t border-white/8 bg-[#121212] py-20 lg:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#C89B4D]">04. Agendamento Online</p>
            <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#F5F3EF] sm:text-5xl">
              Reserve sua cadeira
            </h2>
          </div>
          {assinaturaAtiva ? (
            <p className="text-xs text-[#C89B4D]">
              Assinatura ativa: {assinaturaAtiva.plano_nome} ({assinaturaAtiva.dias_label})
            </p>
          ) : (
            <button
              type="button"
              onClick={onRequireAuth}
              className="text-xs text-[#A6A29A] underline underline-offset-4 hover:text-[#C89B4D] cursor-pointer"
            >
              Já é assinante? Entre para aplicar seu plano
            </button>
          )}
        </div>

        {/* Step progress indicator */}
        {!confirmed && (
          <div className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stepsMeta.map((s) => {
              const isCurrent = step === s.num;
              const isDone =
                (s.num === 1 && Boolean(barbeiroId)) ||
                (s.num === 2 && Boolean(servicoId)) ||
                (s.num === 3 && Boolean(data && horario));
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num === 1) setStep(1);
                    else if (s.num === 2 && barbeiroId) setStep(2);
                    else if (s.num === 3 && barbeiroId && servicoId) setStep(3);
                    else if (s.num === 4 && barbeiroId && servicoId && horario) setStep(4);
                  }}
                  className={`flex items-center gap-2 border-b-2 pb-3 text-left text-xs font-medium transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-[#C89B4D] text-[#F5F3EF]'
                      : isDone
                      ? 'border-white/25 text-[#A6A29A] hover:text-[#F5F3EF]'
                      : 'border-white/8 text-[#6E6A63]'
                  }`}
                >
                  <span className="font-mono text-[#C89B4D] tabular-nums">0{s.num}.</span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-8 border border-white/10 bg-[#161616] p-6 sm:p-8">
          {confirmed ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#C89B4D]" aria-hidden="true" />
              <h3 className="mt-4 font-display text-3xl font-semibold text-[#F5F3EF]">
                Agendamento confirmado
              </h3>
              <p className="mt-2 text-sm text-[#A6A29A]">
                Horário reservado na Barbearia Irmãos Dias. Código #{confirmed.id}
              </p>

              <div className="mx-auto mt-8 max-w-md divide-y divide-white/8 border-y border-white/8 text-left text-sm">
                <div className="flex justify-between py-3">
                  <span className="text-[#A6A29A]">Barbeiro</span>
                  <span className="font-medium text-[#F5F3EF]">{confirmed.barbeiro_nome}</span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#A6A29A]">Serviço</span>
                  <span className="font-medium text-[#F5F3EF]">{confirmed.servico_nome}</span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#A6A29A]">Data e horário</span>
                  <span className="font-mono text-[#F5F3EF] tabular-nums">
                    {formatDateBR(confirmed.data)} · {confirmed.horario}
                  </span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#A6A29A]">Valor final</span>
                  <span className="font-mono font-semibold text-[#C89B4D] tabular-nums">
                    {confirmed.coberto_pelo_plano && confirmed.valor_final === 0
                      ? 'Incluso no plano'
                      : formatBRL(confirmed.valor_final)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={resetWizard}
                className="mt-8 inline-flex h-11 items-center justify-center rounded-sm bg-[#C89B4D] px-7 text-sm font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] cursor-pointer"
              >
                Fazer novo agendamento
              </button>
            </div>
          ) : (
            <>
              {/* Step 1: Choose Barber */}
              {step === 1 && (
                <div>
                  <h3 className="text-lg font-semibold text-[#F5F3EF]">Escolha o barbeiro</h3>
                  <p className="mt-1 text-sm text-[#A6A29A]">
                    Profissionais disponíveis na nossa bancada.
                  </p>
                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {barbeiros.map((b) => {
                      const active = barbeiroId === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setBarbeiroId(b.id);
                            setErrorMsg(null);
                            setStep(2);
                          }}
                          className={`flex flex-col border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#C89B4D] bg-[#1E1A13]'
                              : 'border-white/10 bg-[#1B1B1B] hover:border-[#C89B4D]/50'
                          }`}
                        >
                          <img
                            src={b.foto_url}
                            alt={b.nome}
                            referrerPolicy="no-referrer"
                            className="aspect-[4/3] w-full object-cover object-top"
                          />
                          <div className="p-4">
                            <p className="text-xs text-[#C89B4D]">{b.especialidade}</p>
                            <p className="mt-0.5 text-base font-semibold text-[#F5F3EF]">
                              {b.nome}
                            </p>
                            <p className="mt-1 font-mono text-xs text-[#A6A29A] tabular-nums">
                              {b.horario_inicio}–{b.horario_fim}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 2: Choose Service */}
              {step === 2 && (
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-[#F5F3EF]">Escolha o serviço</h3>
                      <p className="mt-1 text-sm text-[#A6A29A]">
                        Barbeiro selecionado: {selectedBarber?.nome}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1 text-xs text-[#A6A29A] hover:text-[#F5F3EF] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" /> Voltar
                    </button>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {servicos.map((s) => {
                      const active = servicoId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setServicoId(s.id);
                            setErrorMsg(null);
                            setStep(3);
                          }}
                          className={`flex items-start justify-between gap-4 border p-4 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#C89B4D] bg-[#1E1A13]'
                              : 'border-white/10 bg-[#1B1B1B] hover:border-[#C89B4D]/50'
                          }`}
                        >
                          <div>
                            <p className="text-xs text-[#A6A29A]">
                              {s.categoria} · {s.duracao_min} min
                            </p>
                            <p className="mt-1 text-sm font-semibold text-[#F5F3EF]">{s.nome}</p>
                            <p className="mt-1 text-xs text-[#A6A29A]">{s.descricao}</p>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#C89B4D] tabular-nums shrink-0">
                            {formatBRL(Number(s.preco))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 3: Date & Available Time */}
              {step === 3 && (
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-[#F5F3EF]">
                        Escolha a data e o horário
                      </h3>
                      <p className="mt-1 text-sm text-[#A6A29A]">
                        {selectedBarber?.nome} · {selectedService?.nome} (
                        {selectedService?.duracao_min} min)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1 text-xs text-[#A6A29A] hover:text-[#F5F3EF] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" /> Voltar
                    </button>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-12">
                    <div className="md:col-span-5">
                      <label
                        htmlFor="booking-date"
                        className="mb-2 flex items-center gap-2 text-xs font-medium text-[#D6D2CA]"
                      >
                        <Calendar className="h-4 w-4 text-[#C89B4D]" aria-hidden="true" />
                        Data do atendimento
                      </label>
                      <input
                        id="booking-date"
                        type="date"
                        value={data}
                        min="2026-12-28"
                        onChange={(e) => {
                          setData(e.target.value);
                          setErrorMsg(null);
                        }}
                        className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 font-mono text-sm text-[#F5F3EF] scheme-dark"
                      />
                      <p className="mt-2 text-xs text-[#A6A29A]">
                        Dia selecionado: <span className="text-[#F5F3EF]">{weekdayInfo.name}</span>
                      </p>

                      {planPreview && (
                        <div
                          className={`mt-4 border p-3.5 text-xs leading-relaxed ${
                            planPreview.blocked
                              ? 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                              : 'border-[#C89B4D]/40 bg-[#1E1A13] text-[#F5F3EF]'
                          }`}
                        >
                          <p className="font-semibold text-[#C89B4D]">Regra do seu plano</p>
                          <p className="mt-1">{planPreview.message}</p>
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-7">
                      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#D6D2CA]">
                        <Clock className="h-4 w-4 text-[#C89B4D]" aria-hidden="true" />
                        Horários disponíveis
                      </div>

                      {loadingSlots ? (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {Array.from({ length: 8 }).map((_, i) => (
                            <div
                              key={i}
                              className="h-11 animate-pulse rounded-sm border border-white/8 bg-[#1F1F1F]"
                            />
                          ))}
                        </div>
                      ) : diaFechado ? (
                        <div className="border border-white/10 bg-[#0D0D0D] p-5 text-sm text-[#A6A29A]">
                          {diaFechado} Escolha uma data entre segunda-feira e sábado.
                        </div>
                      ) : slots.length === 0 ? (
                        <div className="border border-white/10 bg-[#0D0D0D] p-5 text-sm text-[#A6A29A]">
                          Nenhum horário disponível para esta data.
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {slots.map((slot) => {
                            const active = horario === slot.horario;
                            return (
                              <button
                                key={slot.horario}
                                type="button"
                                disabled={!slot.disponivel}
                                onClick={() => {
                                  setHorario(slot.horario);
                                  setErrorMsg(null);
                                }}
                                title={slot.disponivel ? 'Horário livre' : slot.motivo}
                                className={`h-11 rounded-sm border font-mono text-sm tabular-nums transition-colors ${
                                  !slot.disponivel
                                    ? 'cursor-not-allowed border-white/5 bg-[#101010] text-[#4E4B46] line-through'
                                    : active
                                    ? 'border-[#C89B4D] bg-[#C89B4D] font-semibold text-[#0D0D0D] cursor-pointer'
                                    : 'border-white/12 bg-[#0D0D0D] text-[#F5F3EF] hover:border-[#C89B4D] cursor-pointer'
                                }`}
                              >
                                {slot.horario}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-6 flex justify-end">
                        <button
                          type="button"
                          disabled={!horario}
                          onClick={() => setStep(4)}
                          className="inline-flex h-11 items-center gap-2 rounded-sm bg-[#C89B4D] px-6 text-sm font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          Revisar e confirmar <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 4: Confirm Details */}
              {step === 4 && (
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-lg font-semibold text-[#F5F3EF]">
                      Confirme seus dados
                    </h3>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-1 text-xs text-[#A6A29A] hover:text-[#F5F3EF] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" /> Alterar horário
                    </button>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-12">
                    <div className="space-y-4 md:col-span-7">
                      <div>
                        <label
                          htmlFor="cliente-nome"
                          className="mb-1.5 block text-xs font-medium text-[#D6D2CA]"
                        >
                          Nome completo
                        </label>
                        <input
                          id="cliente-nome"
                          type="text"
                          value={clienteNome}
                          onChange={(e) => setClienteNome(e.target.value)}
                          placeholder="Ex.: Carlos Eduardo"
                          className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="cliente-tel"
                          className="mb-1.5 block text-xs font-medium text-[#D6D2CA]"
                        >
                          Telefone / WhatsApp
                        </label>
                        <input
                          id="cliente-tel"
                          type="tel"
                          value={clienteTelefone}
                          onChange={(e) => setClienteTelefone(e.target.value)}
                          placeholder="(11) 99999-9999"
                          className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 font-mono text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="cliente-obs"
                          className="mb-1.5 block text-xs font-medium text-[#D6D2CA]"
                        >
                          Observações (opcional)
                        </label>
                        <input
                          id="cliente-obs"
                          type="text"
                          value={observacoes}
                          onChange={(e) => setObservacoes(e.target.value)}
                          placeholder="Ex.: Degradê baixo, preservar volume em cima"
                          className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
                        />
                      </div>

                      {assinaturaAtiva && planPreview && (
                        <label className="flex cursor-pointer items-start gap-3 border border-white/10 bg-[#0D0D0D] p-3.5 text-xs text-[#D6D2CA]">
                          <input
                            type="checkbox"
                            checked={usarPlano}
                            onChange={(e) => setUsarPlano(e.target.checked)}
                            className="mt-0.5 accent-[#C89B4D]"
                          />
                          <span>
                            <strong className="text-[#F5F3EF]">
                              Validar e aplicar meu {assinaturaAtiva.plano_nome}
                            </strong>
                            <span className="mt-0.5 block text-[#A6A29A]">
                              {planPreview.message}
                            </span>
                          </span>
                        </label>
                      )}
                    </div>

                    <div className="flex flex-col justify-between border border-white/10 bg-[#0D0D0D] p-5 md:col-span-5">
                      <div>
                        <p className="text-xs font-medium text-[#C89B4D]">Resumo do horário</p>
                        <dl className="mt-4 divide-y divide-white/8 text-sm">
                          <div className="flex justify-between py-2.5">
                            <dt className="text-[#A6A29A]">Barbeiro</dt>
                            <dd className="text-[#F5F3EF]">{selectedBarber?.nome}</dd>
                          </div>
                          <div className="flex justify-between py-2.5">
                            <dt className="text-[#A6A29A]">Serviço</dt>
                            <dd className="text-right text-[#F5F3EF]">{selectedService?.nome}</dd>
                          </div>
                          <div className="flex justify-between py-2.5">
                            <dt className="text-[#A6A29A]">Data</dt>
                            <dd className="font-mono text-[#F5F3EF] tabular-nums">
                              {formatDateBR(data)}
                            </dd>
                          </div>
                          <div className="flex justify-between py-2.5">
                            <dt className="text-[#A6A29A]">Horário</dt>
                            <dd className="font-mono text-[#F5F3EF] tabular-nums">{horario}</dd>
                          </div>
                          <div className="flex justify-between py-3 font-semibold">
                            <dt className="text-[#F5F3EF]">Total previsto</dt>
                            <dd className="font-mono text-[#C89B4D] tabular-nums">
                              {usarPlano && planPreview
                                ? planPreview.covered
                                  ? 'Incluso no plano'
                                  : formatBRL(planPreview.estimatedPrice)
                                : formatBRL(Number(selectedService?.preco ?? 0))}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleConfirm}
                        className="mt-6 flex h-12 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-sm font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] disabled:opacity-50 cursor-pointer"
                      >
                        {submitting ? 'Validando e confirmando...' : 'Confirmar Agendamento'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-6 flex items-start gap-2.5 border border-red-500/40 bg-red-950/35 p-4 text-sm text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
