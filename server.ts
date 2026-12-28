import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { getDb, queryAll, queryOne, runSql } from './server/db.ts';
import {
  attachOptionalUser,
  hashPassword,
  requireAuth,
  requireRoles,
  safeEqualStrings,
  signToken,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import type { AuthUser, Plano, UserRole } from './src/types.ts';

const app = express();
app.use(express.json({ limit: '1mb' }));

// Security headers (no X-Frame-Options so AI Studio preview iframe works seamlessly)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

interface RawPlanoRow {
  id: number;
  categoria: 'Cabelo' | 'Cabelo + Barba' | 'Barba';
  tier: 'White' | 'Silver' | 'Black';
  nome: string;
  preco_mensal: number;
  dias_permitidos: string;
  dias_label: string;
  inclui_cabelo: number;
  inclui_barba: number;
  desconto_sobrancelha: number;
  desconto_extras: number;
  beneficios: string;
}

interface RawUsuarioRow {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  password_hash: string | null;
  role: UserRole;
}

function mapPlano(row: RawPlanoRow): Plano {
  let beneficios: string[] = [];
  try {
    beneficios = JSON.parse(row.beneficios) as string[];
  } catch {
    beneficios = [];
  }
  return {
    id: row.id,
    categoria: row.categoria,
    tier: row.tier,
    nome: row.nome,
    preco_mensal: Number(row.preco_mensal),
    dias_permitidos: row.dias_permitidos
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n)),
    dias_label: row.dias_label,
    inclui_cabelo: Boolean(row.inclui_cabelo),
    inclui_barba: Boolean(row.inclui_barba),
    desconto_sobrancelha: Number(row.desconto_sobrancelha),
    desconto_extras: Number(row.desconto_extras),
    beneficios,
  };
}

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidTimeString(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getDayOfWeekPt(dateStr: string): { dayNumber: number; name: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(Date.UTC(y, m - 1, d));
  const dayNumber = dateObj.getUTCDay(); // 0 = Sun .. 6 = Sat
  const names = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];
  return { dayNumber, name: names[dayNumber] ?? 'Dia' };
}

function getActiveSubscription(
  db: Awaited<ReturnType<typeof getDb>>,
  usuarioId: number
) {
  const row = queryOne<{
    id: number;
    usuario_id: number;
    plano_id: number;
    plano_nome: string;
    plano_categoria: string;
    plano_tier: string;
    dias_permitidos: string;
    dias_label: string;
    inclui_cabelo: number;
    inclui_barba: number;
    desconto_sobrancelha: number;
    desconto_extras: number;
    status: 'Ativa' | 'Pendente' | 'Cancelada';
    data_inicio: string;
    data_renovacao: string;
    valor_mensal: number;
  }>(
    db,
    `SELECT a.id, a.usuario_id, a.plano_id, p.nome AS plano_nome,
            p.categoria AS plano_categoria, p.tier AS plano_tier,
            p.dias_permitidos, p.dias_label, p.inclui_cabelo, p.inclui_barba,
            p.desconto_sobrancelha, p.desconto_extras,
            a.status, a.data_inicio, a.data_renovacao, a.valor_mensal
     FROM assinaturas a
     INNER JOIN planos p ON p.id = a.plano_id
     WHERE a.usuario_id = ? AND a.status = 'Ativa'
     ORDER BY a.id DESC
     LIMIT 1`,
    [usuarioId]
  );

  if (!row) return null;
  return {
    ...row,
    dias_permitidos: row.dias_permitidos
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n)),
    inclui_cabelo: Boolean(row.inclui_cabelo),
    inclui_barba: Boolean(row.inclui_barba),
    desconto_sobrancelha: Number(row.desconto_sobrancelha),
    desconto_extras: Number(row.desconto_extras),
    valor_mensal: Number(row.valor_mensal),
  };
}

function addMonths(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return dt.toISOString().slice(0, 10);
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Auth status for first-run staff claim UI
app.get('/api/auth/status', async (_req: Request, res: Response) => {
  const db = await getDb();
  const adminRow = queryOne<{ password_hash: string | null }>(
    db,
    `SELECT password_hash FROM usuarios WHERE role = 'Admin' ORDER BY id ASC LIMIT 1`
  );
  const adminProRow = queryOne<{ password_hash: string | null }>(
    db,
    `SELECT password_hash FROM usuarios WHERE role = 'AdminPro' ORDER BY id ASC LIMIT 1`
  );

  const adminUsesEnv = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const adminProUsesEnv = Boolean(
    process.env.ADMIN_PRO_PASSWORD && process.env.ADMIN_PRO_PASSWORD.trim().length > 0
  );

  res.json({
    adminClaimed: adminUsesEnv || Boolean(adminRow?.password_hash),
    adminProClaimed: adminProUsesEnv || Boolean(adminProRow?.password_hash),
    adminUsesEnv,
    adminProUsesEnv,
  });
});

// First-run atomic setup for Admin / AdminPro password (locks once claimed or if env is set)
app.post('/api/auth/setup-staff', async (req: Request, res: Response) => {
  const { role, password, nome } = req.body as {
    role?: string;
    password?: string;
    nome?: string;
  };

  if (role !== 'Admin' && role !== 'AdminPro') {
    res.status(400).json({ error: 'Perfil inválido para configuração inicial.' });
    return;
  }

  const trimmedPassword = typeof password === 'string' ? password.trim() : '';
  if (trimmedPassword.length < 6) {
    res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
    return;
  }

  const envConfigured =
    role === 'Admin'
      ? Boolean(process.env.ADMIN_PASSWORD?.trim())
      : Boolean(process.env.ADMIN_PRO_PASSWORD?.trim());

  if (envConfigured) {
    res.status(403).json({
      error: `O acesso ${role} já está definido via variável de ambiente no servidor.`,
    });
    return;
  }

  const db = await getDb();
  const staff = queryOne<RawUsuarioRow>(
    db,
    `SELECT id, nome, email, telefone, password_hash, role
     FROM usuarios
     WHERE role = ?
     ORDER BY id ASC
     LIMIT 1`,
    [role]
  );

  if (!staff) {
    res.status(404).json({ error: 'Conta de equipe não encontrada.' });
    return;
  }

  if (staff.password_hash) {
    res.status(409).json({
      error: `O acesso ${role} já foi configurado anteriormente. Utilize a aba Entrar.`,
    });
    return;
  }

  const passwordHash = hashPassword(trimmedPassword);
  const finalName =
    typeof nome === 'string' && nome.trim().length >= 2 ? nome.trim().slice(0, 80) : staff.nome;

  runSql(db, `UPDATE usuarios SET password_hash = ?, nome = ? WHERE id = ?`, [
    passwordHash,
    finalName,
    staff.id,
  ]);

  const user: AuthUser = {
    id: staff.id,
    nome: finalName,
    email: staff.email,
    telefone: staff.telefone,
    role: staff.role,
  };
  const token = signToken(user);

  res.status(201).json({
    token,
    user,
    assinaturaAtiva: getActiveSubscription(db, user.id),
  });
});

// Register new Cliente account
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const { nome, email, telefone, password } = req.body as {
    nome?: string;
    email?: string;
    telefone?: string;
    password?: string;
  };

  const cleanNome = typeof nome === 'string' ? nome.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanTelefone = typeof telefone === 'string' ? telefone.trim() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (cleanNome.length < 2) {
    res.status(400).json({ error: 'Informe seu nome completo.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (cleanPassword.length < 6) {
    res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
    return;
  }

  const db = await getDb();
  const existing = queryOne<{ id: number }>(db, 'SELECT id FROM usuarios WHERE email = ?', [
    cleanEmail,
  ]);
  if (existing) {
    res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
    return;
  }

  const passwordHash = hashPassword(cleanPassword);
  const { lastInsertRowid } = runSql(
    db,
    `INSERT INTO usuarios (nome, email, telefone, password_hash, role, criado_em)
     VALUES (?, ?, ?, ?, 'Cliente', ?)`,
    [cleanNome.slice(0, 100), cleanEmail, cleanTelefone.slice(0, 30), passwordHash, new Date().toISOString()]
  );

  const user: AuthUser = {
    id: lastInsertRowid,
    nome: cleanNome.slice(0, 100),
    email: cleanEmail,
    telefone: cleanTelefone.slice(0, 30),
    role: 'Cliente',
  };
  const token = signToken(user);

  res.status(201).json({ token, user, assinaturaAtiva: null });
});

// Login (supports env override for Admin / AdminPro passwords)
app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanEmail || !cleanPassword) {
    res.status(400).json({ error: 'Informe e-mail e senha.' });
    return;
  }

  const db = await getDb();
  const row = queryOne<RawUsuarioRow>(
    db,
    `SELECT id, nome, email, telefone, password_hash, role FROM usuarios WHERE email = ?`,
    [cleanEmail]
  );

  if (!row) {
    res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    return;
  }

  let authenticated = false;
  if (row.role === 'Admin' && process.env.ADMIN_PASSWORD?.trim()) {
    authenticated = safeEqualStrings(cleanPassword, process.env.ADMIN_PASSWORD.trim());
  } else if (row.role === 'AdminPro' && process.env.ADMIN_PRO_PASSWORD?.trim()) {
    authenticated = safeEqualStrings(cleanPassword, process.env.ADMIN_PRO_PASSWORD.trim());
  } else if (row.password_hash) {
    authenticated = verifyPassword(cleanPassword, row.password_hash);
  } else if (row.role === 'Admin' || row.role === 'AdminPro') {
    res.status(403).json({
      error: `Esta conta ${row.role} ainda não foi configurada. Use a aba Configurar Equipe.`,
    });
    return;
  }

  if (!authenticated) {
    res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    return;
  }

  const user: AuthUser = {
    id: row.id,
    nome: row.nome,
    email: row.email,
    telefone: row.telefone,
    role: row.role,
  };
  const token = signToken(user);

  res.json({
    token,
    user,
    assinaturaAtiva: getActiveSubscription(db, user.id),
  });
});

app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res: Response) => {
  const db = await getDb();
  const user = req.user!;
  res.json({
    user,
    assinaturaAtiva: getActiveSubscription(db, user.id),
  });
});

// Public catalog endpoints
app.get('/api/public/barbeiros', async (_req: Request, res: Response) => {
  const db = await getDb();
  const rows = queryAll(
    db,
    `SELECT id, nome, especialidade, bio, foto_url, ativo, horario_inicio, horario_fim
     FROM barbeiros
     WHERE ativo = 1
     ORDER BY id ASC`
  );
  res.json(rows);
});

app.get('/api/public/servicos', async (_req: Request, res: Response) => {
  const db = await getDb();
  const rows = queryAll(
    db,
    `SELECT id, nome, categoria, descricao, duracao_min, preco, ativo
     FROM servicos
     WHERE ativo = 1
     ORDER BY id ASC`
  );
  res.json(rows);
});

app.get('/api/public/planos', async (_req: Request, res: Response) => {
  const db = await getDb();
  const rows = queryAll<RawPlanoRow>(
    db,
    `SELECT * FROM planos ORDER BY id ASC`
  );
  res.json(rows.map(mapPlano));
});

// Public availability check (prevents double-booking without exposing PII)
app.get('/api/public/disponibilidade', async (req: Request, res: Response) => {
  const barbeiroId = Number(req.query.barbeiroId);
  const servicoId = Number(req.query.servicoId);
  const data = String(req.query.data ?? '');

  if (!Number.isInteger(barbeiroId) || barbeiroId <= 0 || !isValidDateString(data)) {
    res.status(400).json({ error: 'Informe barbeiroId e data válidos (AAAA-MM-DD).' });
    return;
  }

  const { dayNumber, name } = getDayOfWeekPt(data);
  if (dayNumber === 0) {
    res.json({
      fechado: true,
      motivo: 'A barbearia não funciona aos domingos.',
      diaSemana: name,
      diaNumero: dayNumber,
      slots: [],
    });
    return;
  }

  const db = await getDb();
  const barbeiro = queryOne<{ horario_inicio: string; horario_fim: string }>(
    db,
    `SELECT horario_inicio, horario_fim FROM barbeiros WHERE id = ? AND ativo = 1`,
    [barbeiroId]
  );
  if (!barbeiro) {
    res.status(404).json({ error: 'Barbeiro não encontrado.' });
    return;
  }

  const servico = Number.isInteger(servicoId) && servicoId > 0
    ? queryOne<{ duracao_min: number }>(db, `SELECT duracao_min FROM servicos WHERE id = ?`, [servicoId])
    : null;
  const duracao = servico?.duracao_min ?? 30;

  const ocupados = queryAll<{ horario: string; duracao_min: number }>(
    db,
    `SELECT horario, duracao_min FROM agendamentos
     WHERE barbeiro_id = ? AND data = ? AND status != 'Cancelado'`,
    [barbeiroId, data]
  );

  const startMin = timeToMinutes(barbeiro.horario_inicio);
  const endMin = timeToMinutes(barbeiro.horario_fim);
  const step = 30;
  const slots: Array<{ horario: string; disponivel: boolean; motivo?: string }> = [];

  for (let current = startMin; current + duracao <= endMin; current += step) {
    const slotEnd = current + duracao;
    const conflict = ocupados.some((o) => {
      const oStart = timeToMinutes(o.horario);
      const oEnd = oStart + Number(o.duracao_min);
      return current < oEnd && slotEnd > oStart;
    });
    slots.push({
      horario: minutesToTime(current),
      disponivel: !conflict,
      motivo: conflict ? 'Horário reservado' : undefined,
    });
  }

  res.json({
    fechado: false,
    diaSemana: name,
    diaNumero: dayNumber,
    slots,
  });
});

// Create appointment with backend conflict check + plan weekday rule validation
app.post('/api/agendamentos', attachOptionalUser, async (req: AuthedRequest, res: Response) => {
  const {
    barbeiroId,
    servicoId,
    data,
    horario,
    clienteNome,
    clienteTelefone,
    observacoes,
    usarPlano,
  } = req.body as {
    barbeiroId?: number;
    servicoId?: number;
    data?: string;
    horario?: string;
    clienteNome?: string;
    clienteTelefone?: string;
    observacoes?: string;
    usarPlano?: boolean;
  };

  const bId = Number(barbeiroId);
  const sId = Number(servicoId);
  const cleanData = typeof data === 'string' ? data.trim() : '';
  const cleanHorario = typeof horario === 'string' ? horario.trim() : '';
  const cleanNome =
    req.user && (!clienteNome || !clienteNome.trim())
      ? req.user.nome
      : typeof clienteNome === 'string'
      ? clienteNome.trim()
      : '';
  const cleanTelefone =
    req.user && (!clienteTelefone || !clienteTelefone.trim())
      ? req.user.telefone || 'Não informado'
      : typeof clienteTelefone === 'string'
      ? clienteTelefone.trim()
      : '';
  const cleanObs = typeof observacoes === 'string' ? observacoes.trim().slice(0, 240) : '';

  if (!Number.isInteger(bId) || !Number.isInteger(sId)) {
    res.status(400).json({ error: 'Selecione o barbeiro e o serviço desejados.' });
    return;
  }
  if (!isValidDateString(cleanData) || !isValidTimeString(cleanHorario)) {
    res.status(400).json({ error: 'Data ou horário em formato inválido.' });
    return;
  }
  if (cleanNome.length < 2 || cleanTelefone.length < 6) {
    res.status(400).json({ error: 'Informe seu nome e telefone para confirmar o agendamento.' });
    return;
  }

  const { dayNumber, name: dayName } = getDayOfWeekPt(cleanData);
  if (dayNumber === 0) {
    res.status(400).json({ error: 'Não realizamos atendimentos aos domingos.' });
    return;
  }

  const db = await getDb();
  const barbeiro = queryOne<{ id: number; nome: string; horario_inicio: string; horario_fim: string }>(
    db,
    `SELECT id, nome, horario_inicio, horario_fim FROM barbeiros WHERE id = ? AND ativo = 1`,
    [bId]
  );
  if (!barbeiro) {
    res.status(404).json({ error: 'Barbeiro selecionado não está disponível.' });
    return;
  }

  const servico = queryOne<{
    id: number;
    nome: string;
    categoria: 'Cabelo' | 'Barba' | 'Combo' | 'Extra';
    duracao_min: number;
    preco: number;
  }>(db, `SELECT id, nome, categoria, duracao_min, preco FROM servicos WHERE id = ? AND ativo = 1`, [sId]);
  if (!servico) {
    res.status(404).json({ error: 'Serviço selecionado não encontrado.' });
    return;
  }

  const startMin = timeToMinutes(cleanHorario);
  const endMin = startMin + Number(servico.duracao_min);
  const openMin = timeToMinutes(barbeiro.horario_inicio);
  const closeMin = timeToMinutes(barbeiro.horario_fim);

  if (startMin < openMin || endMin > closeMin) {
    res.status(400).json({
      error: `Horário fora do expediente de ${barbeiro.nome} (${barbeiro.horario_inicio} às ${barbeiro.horario_fim}).`,
    });
    return;
  }

  const existing = queryAll<{ horario: string; duracao_min: number }>(
    db,
    `SELECT horario, duracao_min FROM agendamentos
     WHERE barbeiro_id = ? AND data = ? AND status != 'Cancelado'`,
    [bId, cleanData]
  );

  const hasConflict = existing.some((o) => {
    const oStart = timeToMinutes(o.horario);
    const oEnd = oStart + Number(o.duracao_min);
    return startMin < oEnd && endMin > oStart;
  });

  if (hasConflict) {
    res.status(409).json({
      error: `O horário ${cleanHorario} com ${barbeiro.nome} já foi reservado. Escolha outro horário disponível.`,
    });
    return;
  }

  // Evaluate subscription rules on backend
  const valorOriginal = Number(servico.preco);
  let descontoAplicado = 0;
  let valorFinal = valorOriginal;
  let cobertoPeloPlano = 0;
  let planoUtilizado: string | null = null;

  if (req.user) {
    const assinatura = getActiveSubscription(db, req.user.id);
    if (assinatura && usarPlano !== false) {
      const diaPermitido = assinatura.dias_permitidos.includes(dayNumber);
      const isSobrancelha = servico.nome.toLowerCase().includes('sobrancelha');

      if (servico.categoria === 'Cabelo') {
        if (assinatura.inclui_cabelo) {
          if (!diaPermitido) {
            if (usarPlano === true) {
              res.status(400).json({
                error: `Seu ${assinatura.plano_nome} cobre cortes apenas de ${assinatura.dias_label.toLowerCase()}. ${dayName} não é permitida pelo seu plano. Escolha outro dia ou desmarque o uso do plano para agendar avulso.`,
              });
              return;
            }
          } else {
            cobertoPeloPlano = 1;
            descontoAplicado = valorOriginal;
            valorFinal = 0;
            planoUtilizado = assinatura.plano_nome;
          }
        }
      } else if (servico.categoria === 'Barba') {
        if (assinatura.inclui_barba) {
          if (!diaPermitido) {
            if (usarPlano === true) {
              res.status(400).json({
                error: `Seu ${assinatura.plano_nome} cobre barba apenas de ${assinatura.dias_label.toLowerCase()}. ${dayName} não é permitida pelo seu plano. Escolha outro dia ou agende avulso.`,
              });
              return;
            }
          } else {
            cobertoPeloPlano = 1;
            descontoAplicado = valorOriginal;
            valorFinal = 0;
            planoUtilizado = assinatura.plano_nome;
          }
        }
      } else if (servico.categoria === 'Combo') {
        if (assinatura.inclui_cabelo && assinatura.inclui_barba) {
          if (!diaPermitido) {
            if (usarPlano === true) {
              res.status(400).json({
                error: `Seu ${assinatura.plano_nome} é válido apenas de ${assinatura.dias_label.toLowerCase()}. ${dayName} não está incluída nas regras do seu plano.`,
              });
              return;
            }
          } else {
            cobertoPeloPlano = 1;
            descontoAplicado = valorOriginal;
            valorFinal = 0;
            planoUtilizado = assinatura.plano_nome;
          }
        } else if (diaPermitido && (assinatura.inclui_cabelo || assinatura.inclui_barba)) {
          const partialDiscount = assinatura.inclui_cabelo ? 55 : 40;
          descontoAplicado = Math.min(valorOriginal, partialDiscount);
          valorFinal = Math.max(0, Number((valorOriginal - descontoAplicado).toFixed(2)));
          planoUtilizado = assinatura.plano_nome;
        }
      } else if (servico.categoria === 'Extra') {
        if (isSobrancelha && assinatura.desconto_sobrancelha > 0) {
          descontoAplicado = Number(((valorOriginal * assinatura.desconto_sobrancelha) / 100).toFixed(2));
          valorFinal = Math.max(0, Number((valorOriginal - descontoAplicado).toFixed(2)));
          cobertoPeloPlano = assinatura.desconto_sobrancelha === 100 ? 1 : 0;
          planoUtilizado = assinatura.plano_nome;
        } else if (assinatura.desconto_extras > 0) {
          descontoAplicado = Number(((valorOriginal * assinatura.desconto_extras) / 100).toFixed(2));
          valorFinal = Math.max(0, Number((valorOriginal - descontoAplicado).toFixed(2)));
          planoUtilizado = assinatura.plano_nome;
        }
      }
    }
  }

  const { lastInsertRowid } = runSql(
    db,
    `INSERT INTO agendamentos (
      usuario_id, cliente_nome, cliente_telefone, barbeiro_id, servico_id,
      data, horario, duracao_min, valor_original, desconto_aplicado, valor_final,
      coberto_pelo_plano, plano_utilizado, status, observacoes, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmado', ?, ?)`,
    [
      req.user?.id ?? null,
      cleanNome.slice(0, 100),
      cleanTelefone.slice(0, 30),
      bId,
      sId,
      cleanData,
      cleanHorario,
      servico.duracao_min,
      valorOriginal,
      descontoAplicado,
      valorFinal,
      cobertoPeloPlano,
      planoUtilizado,
      cleanObs,
      new Date().toISOString(),
    ]
  );

  res.status(201).json({
    id: lastInsertRowid,
    barbeiro_nome: barbeiro.nome,
    servico_nome: servico.nome,
    data: cleanData,
    horario: cleanHorario,
    duracao_min: servico.duracao_min,
    valor_original: valorOriginal,
    desconto_aplicado: descontoAplicado,
    valor_final: valorFinal,
    coberto_pelo_plano: Boolean(cobertoPeloPlano),
    plano_utilizado: planoUtilizado,
    status: 'Confirmado',
  });
});

// Client portal routes
app.get('/api/cliente/resumo', requireAuth, async (req: AuthedRequest, res: Response) => {
  const db = await getDb();
  const assinatura = getActiveSubscription(db, req.user!.id);
  const agendamentos = queryAll(
    db,
    `SELECT a.id, a.usuario_id, a.cliente_nome, a.cliente_telefone,
            a.barbeiro_id, b.nome AS barbeiro_nome,
            a.servico_id, s.nome AS servico_nome, s.categoria AS servico_categoria,
            a.data, a.horario, a.duracao_min, a.valor_original, a.desconto_aplicado,
            a.valor_final, a.coberto_pelo_plano, a.plano_utilizado,
            a.status, a.observacoes, a.criado_em
     FROM agendamentos a
     INNER JOIN barbeiros b ON b.id = a.barbeiro_id
     INNER JOIN servicos s ON s.id = a.servico_id
     WHERE a.usuario_id = ?
     ORDER BY a.data DESC, a.horario DESC`,
    [req.user!.id]
  );

  res.json({
    assinaturaAtiva: assinatura,
    agendamentos: agendamentos.map((ag) => ({
      ...ag,
      coberto_pelo_plano: Boolean(ag.coberto_pelo_plano),
    })),
  });
});

app.post('/api/planos/assinar', requireAuth, async (req: AuthedRequest, res: Response) => {
  const planoId = Number(req.body?.planoId);
  if (!Number.isInteger(planoId) || planoId <= 0) {
    res.status(400).json({ error: 'Selecione um plano válido.' });
    return;
  }

  const db = await getDb();
  const plano = queryOne<RawPlanoRow>(db, `SELECT * FROM planos WHERE id = ?`, [planoId]);
  if (!plano) {
    res.status(404).json({ error: 'Plano não encontrado.' });
    return;
  }

  // Cancel any previous active subscription for this user
  runSql(
    db,
    `UPDATE assinaturas SET status = 'Cancelada' WHERE usuario_id = ? AND status = 'Ativa'`,
    [req.user!.id]
  );

  const hoje = new Date().toISOString().slice(0, 10);
  const renovacao = addMonths(hoje, 1);

  runSql(
    db,
    `INSERT INTO assinaturas (usuario_id, plano_id, status, data_inicio, data_renovacao, valor_mensal)
     VALUES (?, ?, 'Ativa', ?, ?, ?)`,
    [req.user!.id, plano.id, hoje, renovacao, plano.preco_mensal]
  );

  res.status(201).json({
    assinaturaAtiva: getActiveSubscription(db, req.user!.id),
  });
});

app.delete('/api/cliente/assinatura', requireAuth, async (req: AuthedRequest, res: Response) => {
  const db = await getDb();
  runSql(
    db,
    `UPDATE assinaturas SET status = 'Cancelada' WHERE usuario_id = ? AND status = 'Ativa'`,
    [req.user!.id]
  );
  res.json({ ok: true });
});

app.patch(
  '/api/cliente/agendamentos/:id/cancelar',
  requireAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Agendamento inválido.' });
      return;
    }

    const db = await getDb();
    const row = queryOne<{ id: number; usuario_id: number | null }>(
      db,
      `SELECT id, usuario_id FROM agendamentos WHERE id = ?`,
      [id]
    );
    if (!row || row.usuario_id !== req.user!.id) {
      res.status(404).json({ error: 'Agendamento não encontrado.' });
      return;
    }

    runSql(db, `UPDATE agendamentos SET status = 'Cancelado' WHERE id = ?`, [id]);
    res.json({ ok: true });
  }
);

// ===================== ADMIN ROUTES (Barbeiros e Atendentes) =====================
// Strictly NO global financial data exposed to Admin!
app.get(
  '/api/admin/planos-ativos',
  requireAuth,
  requireRoles('Admin', 'AdminPro'),
  async (_req: AuthedRequest, res: Response) => {
    const db = await getDb();
    const rows = queryAll(
      db,
      `SELECT a.id,
              u.nome AS cliente_nome,
              u.email AS cliente_email,
              u.telefone AS cliente_telefone,
              p.nome AS plano_nome,
              p.categoria AS plano_categoria,
              p.tier AS plano_tier,
              p.dias_label,
              p.desconto_sobrancelha,
              p.desconto_extras,
              a.data_inicio,
              a.data_renovacao,
              a.status
       FROM assinaturas a
       INNER JOIN usuarios u ON u.id = a.usuario_id
       INNER JOIN planos p ON p.id = a.plano_id
       WHERE a.status = 'Ativa'
       ORDER BY u.nome COLLATE NOCASE ASC`
    );
    res.json(rows);
  }
);

app.get(
  '/api/admin/agenda',
  requireAuth,
  requireRoles('Admin', 'AdminPro'),
  async (req: AuthedRequest, res: Response) => {
    const db = await getDb();
    const data = typeof req.query.data === 'string' && isValidDateString(req.query.data) ? req.query.data : null;
    const barbeiroId = Number(req.query.barbeiroId);

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (data) {
      conditions.push('a.data = ?');
      params.push(data);
    }
    if (Number.isInteger(barbeiroId) && barbeiroId > 0) {
      conditions.push('a.barbeiro_id = ?');
      params.push(barbeiroId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = queryAll(
      db,
      `SELECT a.id, a.cliente_nome, a.cliente_telefone,
              a.barbeiro_id, b.nome AS barbeiro_nome,
              a.servico_id, s.nome AS servico_nome, s.categoria AS servico_categoria,
              a.data, a.horario, a.duracao_min,
              a.coberto_pelo_plano, a.plano_utilizado,
              a.status, a.observacoes
       FROM agendamentos a
       INNER JOIN barbeiros b ON b.id = a.barbeiro_id
       INNER JOIN servicos s ON s.id = a.servico_id
       ${where}
       ORDER BY a.data ASC, a.horario ASC`,
      params
    );

    res.json(
      rows.map((r) => ({
        ...r,
        coberto_pelo_plano: Boolean(r.coberto_pelo_plano),
      }))
    );
  }
);

app.patch(
  '/api/admin/agendamentos/:id/status',
  requireAuth,
  requireRoles('Admin', 'AdminPro'),
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? '');
    if (!Number.isInteger(id) || !['Confirmado', 'Concluido', 'Cancelado'].includes(status)) {
      res.status(400).json({ error: 'Dados inválidos para atualizar status.' });
      return;
    }
    const db = await getDb();
    runSql(db, `UPDATE agendamentos SET status = ? WHERE id = ?`, [status, id]);
    res.json({ ok: true });
  }
);

// ===================== ADMIN PRO ROUTES (Dono / Proprietário) =====================
app.get(
  '/api/admin-pro/dashboard',
  requireAuth,
  requireRoles('AdminPro'),
  async (_req: AuthedRequest, res: Response) => {
    const db = await getDb();

    const mrrRow = queryOne<{ mrr: number; ativos: number }>(
      db,
      `SELECT COALESCE(SUM(valor_mensal), 0) AS mrr, COUNT(*) AS ativos
       FROM assinaturas
       WHERE status = 'Ativa'`
    );

    const avulsoRow = queryOne<{ total: number; qtd: number; cobertos: number }>(
      db,
      `SELECT COALESCE(SUM(valor_final), 0) AS total,
              COUNT(*) AS qtd,
              COALESCE(SUM(coberto_pelo_plano), 0) AS cobertos
       FROM agendamentos
       WHERE status != 'Cancelado'`
    );

    const evolucaoMensal = queryAll(
      db,
      `SELECT mes_referencia, mes_label, receita_avulsa, receita_assinaturas, atendimentos, novas_assinaturas
       FROM faturamento_historico
       ORDER BY mes_referencia ASC`
    );

    const distribuicaoPlanos = queryAll(
      db,
      `SELECT p.categoria, p.tier, p.nome,
              COUNT(a.id) AS assinantes,
              COALESCE(SUM(a.valor_mensal), 0) AS receita_mensal
       FROM planos p
       LEFT JOIN assinaturas a ON a.plano_id = p.id AND a.status = 'Ativa'
       GROUP BY p.id
       ORDER BY p.id ASC`
    );

    const desempenhoBarbeiros = queryAll(
      db,
      `SELECT b.id, b.nome, b.especialidade,
              COUNT(CASE WHEN a.status != 'Cancelado' THEN 1 END) AS atendimentos_total,
              COUNT(CASE WHEN a.status = 'Concluido' THEN 1 END) AS concluidos,
              COALESCE(SUM(CASE WHEN a.status != 'Cancelado' THEN a.valor_final ELSE 0 END), 0) AS receita_gerada
       FROM barbeiros b
       LEFT JOIN agendamentos a ON a.barbeiro_id = b.id
       GROUP BY b.id
       ORDER BY atendimentos_total DESC`
    );

    const assinaturas = queryAll(
      db,
      `SELECT a.id, u.nome AS cliente_nome, u.email AS cliente_email, u.telefone AS cliente_telefone,
              p.nome AS plano_nome, p.categoria AS plano_categoria, p.tier AS plano_tier,
              a.valor_mensal, a.status, a.data_inicio, a.data_renovacao
       FROM assinaturas a
       INNER JOIN usuarios u ON u.id = a.usuario_id
       INNER JOIN planos p ON p.id = a.plano_id
       ORDER BY u.nome COLLATE NOCASE ASC`
    );

    const mrr = Number(mrrRow?.mrr ?? 0);
    const receitaAvulsaMes = Number(avulsoRow?.total ?? 0);
    const atendimentosMes = Number(avulsoRow?.qtd ?? 0);
    const cobertos = Number(avulsoRow?.cobertos ?? 0);
    const pagos = Math.max(1, atendimentosMes - cobertos);

    res.json({
      kpis: {
        mrr,
        receitaAvulsaMes,
        receitaTotalMes: Number((mrr + receitaAvulsaMes).toFixed(2)),
        assinantesAtivos: Number(mrrRow?.ativos ?? 0),
        atendimentosMes,
        ticketMedio: Number((receitaAvulsaMes / pagos).toFixed(2)),
        taxaCoberturaPlano:
          atendimentosMes > 0 ? Math.round((cobertos / atendimentosMes) * 100) : 0,
      },
      evolucaoMensal,
      distribuicaoPlanos,
      desempenhoBarbeiros,
      assinaturas,
    });
  }
);

app.post(
  '/api/admin-pro/barbeiros',
  requireAuth,
  requireRoles('AdminPro'),
  async (req: AuthedRequest, res: Response) => {
    const { nome, especialidade, bio, horario_inicio, horario_fim } = req.body as {
      nome?: string;
      especialidade?: string;
      bio?: string;
      horario_inicio?: string;
      horario_fim?: string;
    };

    const cleanNome = typeof nome === 'string' ? nome.trim() : '';
    const cleanEsp = typeof especialidade === 'string' ? especialidade.trim() : '';
    const cleanBio = typeof bio === 'string' ? bio.trim() : '';
    const hIni = typeof horario_inicio === 'string' && isValidTimeString(horario_inicio) ? horario_inicio : '09:00';
    const hFim = typeof horario_fim === 'string' && isValidTimeString(horario_fim) ? horario_fim : '20:00';

    if (cleanNome.length < 2 || cleanEsp.length < 2) {
      res.status(400).json({ error: 'Informe nome e especialidade do barbeiro.' });
      return;
    }

    const db = await getDb();
    const { lastInsertRowid } = runSql(
      db,
      `INSERT INTO barbeiros (nome, especialidade, bio, foto_url, ativo, horario_inicio, horario_fim)
       VALUES (?, ?, ?, '/src/assets/images/service_razor_craft_1798493615347.jpg', 1, ?, ?)`,
      [cleanNome.slice(0, 80), cleanEsp.slice(0, 80), cleanBio.slice(0, 240), hIni, hFim]
    );

    res.status(201).json({ id: lastInsertRowid });
  }
);

app.patch(
  '/api/admin-pro/assinaturas/:id/status',
  requireAuth,
  requireRoles('AdminPro'),
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? '');
    if (!Number.isInteger(id) || !['Ativa', 'Pendente', 'Cancelada'].includes(status)) {
      res.status(400).json({ error: 'Status inválido.' });
      return;
    }
    const db = await getDb();
    runSql(db, `UPDATE assinaturas SET status = ? WHERE id = ?`, [status, id]);
    res.json({ ok: true });
  }
);

app.patch(
  '/api/admin-pro/servicos/:id',
  requireAuth,
  requireRoles('AdminPro'),
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const preco = Number(req.body?.preco);
    const duracaoMin = Number(req.body?.duracao_min);

    if (!Number.isInteger(id) || Number.isNaN(preco) || preco < 0) {
      res.status(400).json({ error: 'Valores inválidos para atualização do serviço.' });
      return;
    }

    const db = await getDb();
    if (!Number.isNaN(duracaoMin) && duracaoMin >= 10) {
      runSql(db, `UPDATE servicos SET preco = ?, duracao_min = ? WHERE id = ?`, [
        preco,
        Math.round(duracaoMin),
        id,
      ]);
    } else {
      runSql(db, `UPDATE servicos SET preco = ? WHERE id = ?`, [preco, id]);
    }
    res.json({ ok: true });
  }
);

// Vite middleware in dev / static dist in production
async function startServer() {
  await getDb();

  const port = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Barbearia Irmãos Dias running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
