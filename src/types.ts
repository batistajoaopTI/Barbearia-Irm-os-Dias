export type UserRole = 'Cliente' | 'Admin' | 'AdminPro';

export interface AuthUser {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  role: UserRole;
}

export interface AuthStatusResponse {
  adminClaimed: boolean;
  adminProClaimed: boolean;
  adminUsesEnv: boolean;
  adminProUsesEnv: boolean;
}

export interface Barbeiro {
  id: number;
  nome: string;
  especialidade: string;
  bio: string;
  foto_url: string;
  ativo: number;
  horario_inicio: string;
  horario_fim: string;
}

export interface Servico {
  id: number;
  nome: string;
  categoria: 'Cabelo' | 'Barba' | 'Combo' | 'Extra';
  descricao: string;
  duracao_min: number;
  preco: number;
  ativo: number;
}

export interface Plano {
  id: number;
  categoria: 'Cabelo' | 'Cabelo + Barba' | 'Barba';
  tier: 'White' | 'Silver' | 'Black';
  nome: string;
  preco_mensal: number;
  dias_permitidos: number[];
  dias_label: string;
  inclui_cabelo: boolean;
  inclui_barba: boolean;
  desconto_sobrancelha: number;
  desconto_extras: number;
  beneficios: string[];
}

export interface AssinaturaAtiva {
  id: number;
  usuario_id: number;
  plano_id: number;
  plano_nome: string;
  plano_categoria: string;
  plano_tier: string;
  dias_permitidos: number[];
  dias_label: string;
  inclui_cabelo: boolean;
  inclui_barba: boolean;
  desconto_sobrancelha: number;
  desconto_extras: number;
  status: 'Ativa' | 'Pendente' | 'Cancelada';
  data_inicio: string;
  data_renovacao: string;
  valor_mensal: number;
}

export interface Agendamento {
  id: number;
  usuario_id: number | null;
  cliente_nome: string;
  cliente_telefone: string;
  barbeiro_id: number;
  barbeiro_nome: string;
  servico_id: number;
  servico_nome: string;
  servico_categoria: string;
  data: string;
  horario: string;
  duracao_min: number;
  valor_original: number;
  desconto_aplicado: number;
  valor_final: number;
  coberto_pelo_plano: boolean;
  plano_utilizado: string | null;
  status: 'Confirmado' | 'Concluido' | 'Cancelado';
  observacoes: string;
  criado_em: string;
}

export interface DisponibilidadeSlot {
  horario: string;
  disponivel: boolean;
  motivo?: string;
}

export interface PlanoAtivoAdminRow {
  id: number;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string;
  plano_nome: string;
  plano_categoria: string;
  plano_tier: string;
  dias_label: string;
  desconto_sobrancelha: number;
  desconto_extras: number;
  data_inicio: string;
  data_renovacao: string;
  status: string;
}

export interface AdminProDashboard {
  kpis: {
    mrr: number;
    receitaAvulsaMes: number;
    receitaTotalMes: number;
    assinantesAtivos: number;
    atendimentosMes: number;
    ticketMedio: number;
    taxaCoberturaPlano: number;
  };
  evolucaoMensal: {
    mes_referencia: string;
    mes_label: string;
    receita_avulsa: number;
    receita_assinaturas: number;
    atendimentos: number;
    novas_assinaturas: number;
  }[];
  distribuicaoPlanos: {
    categoria: string;
    tier: string;
    nome: string;
    assinantes: number;
    receita_mensal: number;
  }[];
  desempenhoBarbeiros: {
    id: number;
    nome: string;
    especialidade: string;
    atendimentos_total: number;
    concluidos: number;
    receita_gerada: number;
  }[];
  assinaturas: {
    id: number;
    cliente_nome: string;
    cliente_email: string;
    cliente_telefone: string;
    plano_nome: string;
    plano_categoria: string;
    plano_tier: string;
    valor_mensal: number;
    status: string;
    data_inicio: string;
    data_renovacao: string;
  }[];
}
