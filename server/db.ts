import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'irmaos-dias.sqlite');

let dbInstance: Database | null = null;

function resolveSqlWasmPath(): string {
  try {
    return require.resolve('sql.js/dist/sql-wasm.wasm');
  } catch {
    return path.resolve(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm');
  }
}

export function persistDb(): void {
  if (!dbInstance) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const data = dbInstance.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

export function queryAll<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function runSql(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): { lastInsertRowid: number; changes: number } {
  db.run(sql, params);
  const idRow = queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id');
  const changesRow = queryOne<{ c: number }>(db, 'SELECT changes() AS c');
  persistDb();
  return {
    lastInsertRowid: Number(idRow?.id ?? 0),
    changes: Number(changesRow?.c ?? 0),
  };
}

function createSchema(db: Database): void {
  db.run(`PRAGMA foreign_keys = ON;`);

  db.run(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      telefone TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      role TEXT NOT NULL CHECK(role IN ('Cliente', 'Admin', 'AdminPro')) DEFAULT 'Cliente',
      criado_em TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS barbeiros (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      especialidade TEXT NOT NULL,
      bio TEXT NOT NULL,
      foto_url TEXT NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1,
      horario_inicio TEXT NOT NULL DEFAULT '09:00',
      horario_fim TEXT NOT NULL DEFAULT '20:00'
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS servicos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      categoria TEXT NOT NULL CHECK(categoria IN ('Cabelo', 'Barba', 'Combo', 'Extra')),
      descricao TEXT NOT NULL,
      duracao_min INTEGER NOT NULL,
      preco REAL NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS planos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      categoria TEXT NOT NULL CHECK(categoria IN ('Cabelo', 'Cabelo + Barba', 'Barba')),
      tier TEXT NOT NULL CHECK(tier IN ('White', 'Silver', 'Black')),
      nome TEXT NOT NULL,
      preco_mensal REAL NOT NULL,
      dias_permitidos TEXT NOT NULL,
      dias_label TEXT NOT NULL,
      inclui_cabelo INTEGER NOT NULL DEFAULT 0,
      inclui_barba INTEGER NOT NULL DEFAULT 0,
      desconto_sobrancelha INTEGER NOT NULL DEFAULT 0,
      desconto_extras INTEGER NOT NULL DEFAULT 0,
      beneficios TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS assinaturas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      plano_id INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Ativa', 'Pendente', 'Cancelada')) DEFAULT 'Ativa',
      data_inicio TEXT NOT NULL,
      data_renovacao TEXT NOT NULL,
      valor_mensal REAL NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
      FOREIGN KEY (plano_id) REFERENCES planos(id)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS agendamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER,
      cliente_nome TEXT NOT NULL,
      cliente_telefone TEXT NOT NULL,
      barbeiro_id INTEGER NOT NULL,
      servico_id INTEGER NOT NULL,
      data TEXT NOT NULL,
      horario TEXT NOT NULL,
      duracao_min INTEGER NOT NULL,
      valor_original REAL NOT NULL,
      desconto_aplicado REAL NOT NULL DEFAULT 0,
      valor_final REAL NOT NULL,
      coberto_pelo_plano INTEGER NOT NULL DEFAULT 0,
      plano_utilizado TEXT,
      status TEXT NOT NULL CHECK(status IN ('Confirmado', 'Concluido', 'Cancelado')) DEFAULT 'Confirmado',
      observacoes TEXT NOT NULL DEFAULT '',
      criado_em TEXT NOT NULL,
      FOREIGN KEY (barbeiro_id) REFERENCES barbeiros(id),
      FOREIGN KEY (servico_id) REFERENCES servicos(id)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS faturamento_historico (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mes_referencia TEXT NOT NULL UNIQUE,
      mes_label TEXT NOT NULL,
      receita_avulsa REAL NOT NULL,
      receita_assinaturas REAL NOT NULL,
      atendimentos INTEGER NOT NULL,
      novas_assinaturas INTEGER NOT NULL
    );
  `);
}

function seedDatabase(db: Database): void {
  const existingBarbeiros = queryOne<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM barbeiros');
  if ((existingBarbeiros?.c ?? 0) > 0) return;

  const nowIso = new Date().toISOString();

  // Seed staff accounts without hardcoded passwords (claimed on first run or overridden via env vars)
  db.run(
    `INSERT OR IGNORE INTO usuarios (nome, email, telefone, password_hash, role, criado_em)
     VALUES (?, ?, ?, NULL, 'Admin', ?)`,
    ['Equipe Barbeiros', 'admin@irmaosdias.com.br', '(11) 99000-1001', nowIso]
  );
  db.run(
    `INSERT OR IGNORE INTO usuarios (nome, email, telefone, password_hash, role, criado_em)
     VALUES (?, ?, ?, NULL, 'AdminPro', ?)`,
    ['Diretoria Irmãos Dias', 'dono@irmaosdias.com.br', '(11) 99000-1000', nowIso]
  );

  // Seed 3 Barbeiros matching the generated portraits exactly
  const barbeiros = [
    [
      'Gabriel Dias',
      'Degradê & Navalhado',
      'Sócio-fundador especialista em fade navalhado de alta precisão, acabamentos geométricos e estilos contemporâneos.',
      '/src/assets/images/barber_gabriel_dias_1798493614971.jpg',
      '09:00',
      '20:00',
    ],
    [
      'Lucas Dias',
      'Corte Clássico & Visagismo',
      'Sócio-fundador com 14 anos de bancada. Referência em cortes na tesoura, penteado clássico e consultoria de visagismo.',
      '/src/assets/images/barber_lucas_mendes_1798493617350.jpg',
      '09:00',
      '20:00',
    ],
    [
      'Bruno Silva',
      'Fade & Barboterapia',
      'Barbeiro master focado em skin fade, modelagem de barba com toalha quente e ritual completo na navalha.',
      '/src/assets/images/barber_rafael_dias_1798493615561.jpg',
      '10:00',
      '20:00',
    ],
  ];

  for (const b of barbeiros) {
    db.run(
      `INSERT INTO barbeiros (nome, especialidade, bio, foto_url, ativo, horario_inicio, horario_fim)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
      b
    );
  }

  // Seed Serviços
  const servicos = [
    [
      'Corte Degradê / Social',
      'Cabelo',
      'Consultoria rápida, corte na máquina e tesoura, acabamento navalhado e finalização com pomada premium.',
      40,
      55.0,
    ],
    [
      'Barba Tradicional',
      'Barba',
      'Alinhamento simétrico, toalha quente com óleos essenciais, navalha descartável e bálsamo pós-barba.',
      30,
      40.0,
    ],
    [
      'Corte + Barba',
      'Combo',
      'Experiência completa Irmãos Dias combinando corte personalizado e barboterapia com toalha quente.',
      60,
      85.0,
    ],
    [
      'Sobrancelha',
      'Extra',
      'Design masculino limpo e natural feito na navalha ou pinça, preservando a expressão facial.',
      15,
      20.0,
    ],
    [
      'Pezinho & Acabamento',
      'Extra',
      'Manutenção de contornos da nuca, costeletas e testa entre um corte completo e outro.',
      15,
      25.0,
    ],
    [
      'Hidratação & Ozônio',
      'Extra',
      'Tratamento capilar revitalizante para couro cabeludo e fios ressecados com massagem craniana.',
      30,
      50.0,
    ],
  ];

  for (const s of servicos) {
    db.run(
      `INSERT INTO servicos (nome, categoria, descricao, duracao_min, preco, ativo)
       VALUES (?, ?, ?, ?, ?, 1)`,
      s
    );
  }

  // Seed the exact 8 Monthly Plans from the specification
  const planos = [
    // Cabelo
    [
      'Cabelo',
      'White',
      'Cabelo · Plano White',
      64.9,
      '1,2',
      'Segunda a terça',
      1,
      0,
      30,
      5,
      JSON.stringify([
        'Corte ilimitado de segunda a terça',
        '30% de desconto na sobrancelha',
        '5% de desconto em serviços extras e produtos',
      ]),
    ],
    [
      'Cabelo',
      'Silver',
      'Cabelo · Plano Silver',
      84.9,
      '1,2,3,4',
      'Segunda a quinta',
      1,
      0,
      50,
      10,
      JSON.stringify([
        'Corte ilimitado de segunda a quinta',
        '50% de desconto na sobrancelha',
        '10% de desconto em serviços extras e produtos',
      ]),
    ],
    [
      'Cabelo',
      'Black',
      'Cabelo · Plano Black',
      99.9,
      '1,2,3,4,5,6',
      'Segunda a sábado',
      1,
      0,
      100,
      15,
      JSON.stringify([
        'Corte ilimitado de segunda a sábado',
        'Sobrancelha grátis',
        '15% de desconto em serviços extras e produtos',
      ]),
    ],
    // Cabelo + Barba
    [
      'Cabelo + Barba',
      'White',
      'Cabelo + Barba · Plano White',
      119.9,
      '1,2',
      'Segunda a terça',
      1,
      1,
      30,
      5,
      JSON.stringify([
        'Corte de cabelo e barba ilimitados de segunda a terça',
        '30% de desconto na sobrancelha',
        '5% de desconto em serviços extras e produtos',
      ]),
    ],
    [
      'Cabelo + Barba',
      'Silver',
      'Cabelo + Barba · Plano Silver',
      139.9,
      '1,2,3,4',
      'Segunda a quinta',
      1,
      1,
      50,
      10,
      JSON.stringify([
        'Corte de cabelo e barba ilimitados de segunda a quinta',
        '50% de desconto na sobrancelha',
        '10% de desconto em serviços extras e produtos',
      ]),
    ],
    [
      'Cabelo + Barba',
      'Black',
      'Cabelo + Barba · Plano Black',
      159.9,
      '1,2,3,4,5,6',
      'Segunda a sábado',
      1,
      1,
      100,
      15,
      JSON.stringify([
        'Corte de cabelo e barba ilimitados de segunda a sábado',
        'Sobrancelha grátis',
        '15% de desconto em serviços extras e produtos',
      ]),
    ],
    // Barba
    [
      'Barba',
      'White',
      'Barba · Plano White',
      54.9,
      '1,2,3',
      'Segunda a quarta',
      0,
      1,
      0,
      5,
      JSON.stringify([
        'Corte de barba ilimitado de segunda a quarta',
        '5% de desconto em serviços extras e produtos',
      ]),
    ],
    [
      'Barba',
      'Black',
      'Barba · Plano Black',
      79.9,
      '1,2,3,4,5,6',
      'Segunda a sábado',
      0,
      1,
      0,
      15,
      JSON.stringify([
        'Corte de barba ilimitado de segunda a sábado',
        '15% de desconto em serviços extras e produtos',
      ]),
    ],
  ];

  for (const p of planos) {
    db.run(
      `INSERT INTO planos (
        categoria, tier, nome, preco_mensal, dias_permitidos, dias_label,
        inclui_cabelo, inclui_barba, desconto_sobrancelha, desconto_extras, beneficios
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      p
    );
  }

  // Seed realistic subscribers (unsorted intentionally so ORDER BY Nome ASC visibly proves sorting!)
  const assinantesSeed: Array<{
    nome: string;
    email: string;
    telefone: string;
    planoId: number;
    valor: number;
    inicio: string;
    renovacao: string;
  }> = [
    { nome: 'Thiago Ribeiro', email: 'thiago.ribeiro@exemplo.com', telefone: '(11) 98412-3011', planoId: 6, valor: 159.9, inicio: '2026-08-12', renovacao: '2027-01-12' },
    { nome: 'André Almeida', email: 'andre.almeida@exemplo.com', telefone: '(11) 99123-4420', planoId: 3, valor: 99.9, inicio: '2026-09-05', renovacao: '2027-01-05' },
    { nome: 'Mateus Oliveira', email: 'mateus.oliveira@exemplo.com', telefone: '(11) 98765-2219', planoId: 5, valor: 139.9, inicio: '2026-10-18', renovacao: '2027-01-18' },
    { nome: 'Felipe Costa', email: 'felipe.costa@exemplo.com', telefone: '(11) 97234-8812', planoId: 2, valor: 84.9, inicio: '2026-07-22', renovacao: '2027-01-22' },
    { nome: 'Diego Santana', email: 'diego.santana@exemplo.com', telefone: '(11) 96321-7704', planoId: 8, valor: 79.9, inicio: '2026-11-02', renovacao: '2027-01-02' },
    { nome: 'Caio Martins', email: 'caio.martins@exemplo.com', telefone: '(11) 99801-5532', planoId: 6, valor: 159.9, inicio: '2026-09-28', renovacao: '2027-01-28' },
    { nome: 'Gustavo Ferreira', email: 'gustavo.ferreira@exemplo.com', telefone: '(11) 98234-1190', planoId: 4, valor: 119.9, inicio: '2026-11-15', renovacao: '2027-01-15' },
    { nome: 'Rafael Cardoso', email: 'rafael.cardoso@exemplo.com', telefone: '(11) 97745-6091', planoId: 1, valor: 64.9, inicio: '2026-10-08', renovacao: '2027-01-08' },
    { nome: 'Bruno Henrique Lima', email: 'bruno.lima@exemplo.com', telefone: '(11) 99512-3381', planoId: 7, valor: 54.9, inicio: '2026-12-01', renovacao: '2027-01-01' },
    { nome: 'Henrique Souza', email: 'henrique.souza@exemplo.com', telefone: '(11) 98109-4472', planoId: 3, valor: 99.9, inicio: '2026-08-29', renovacao: '2027-01-29' },
    { nome: 'Leonardo Rocha', email: 'leonardo.rocha@exemplo.com', telefone: '(11) 96654-1208', planoId: 5, valor: 139.9, inicio: '2026-10-24', renovacao: '2027-01-24' },
    { nome: 'Vitor Barros', email: 'vitor.barros@exemplo.com', telefone: '(11) 99201-7750', planoId: 6, valor: 159.9, inicio: '2026-09-14', renovacao: '2027-01-14' },
  ];

  for (const a of assinantesSeed) {
    db.run(
      `INSERT INTO usuarios (nome, email, telefone, password_hash, role, criado_em)
       VALUES (?, ?, ?, NULL, 'Cliente', ?)`,
      [a.nome, a.email, a.telefone, `${a.inicio}T12:00:00.000Z`]
    );
    const uRow = queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id');
    if (uRow) {
      db.run(
        `INSERT INTO assinaturas (usuario_id, plano_id, status, data_inicio, data_renovacao, valor_mensal)
         VALUES (?, ?, 'Ativa', ?, ?, ?)`,
        [uRow.id, a.planoId, a.inicio, a.renovacao, a.valor]
      );
    }
  }

  // Seed upcoming and recent appointments around 2026-12-28 (Monday)
  const agendamentosSeed = [
    ['André Almeida', '(11) 99123-4420', 1, 1, '2026-12-28', '10:00', 40, 55, 55, 0, 1, 'Cabelo · Plano Black', 'Concluido', 'Fade baixo na zero'],
    ['Caio Martins', '(11) 99801-5532', 2, 3, '2026-12-28', '11:00', 60, 85, 85, 0, 1, 'Cabelo + Barba · Plano Black', 'Concluido', 'Toalha quente'],
    ['Pedro Augusto', '(11) 98333-1920', 3, 3, '2026-12-28', '14:00', 60, 85, 0, 85, 0, null, 'Confirmado', 'Primeira visita'],
    ['Thiago Ribeiro', '(11) 98412-3011', 1, 3, '2026-12-28', '15:30', 60, 85, 85, 0, 1, 'Cabelo + Barba · Plano Black', 'Confirmado', 'Alinhar barba quadrada'],
    ['Daniel Moraes', '(11) 97410-8833', 2, 1, '2026-12-28', '16:00', 40, 55, 0, 55, 0, null, 'Confirmado', 'Social tesoura'],
    ['Diego Santana', '(11) 96321-7704', 3, 2, '2026-12-28', '17:00', 30, 40, 40, 0, 1, 'Barba · Plano Black', 'Confirmado', ''],
    ['Lucas Nogueira', '(11) 99442-1204', 1, 1, '2026-12-29', '09:30', 40, 55, 0, 55, 0, null, 'Confirmado', ''],
    ['Gustavo Ferreira', '(11) 98234-1190', 2, 3, '2026-12-29', '11:00', 60, 85, 85, 0, 1, 'Cabelo + Barba · Plano White', 'Confirmado', 'Terça-feira coberta pelo plano'],
    ['Mateus Oliveira', '(11) 98765-2219', 3, 3, '2026-12-29', '14:30', 60, 85, 85, 0, 1, 'Cabelo + Barba · Plano Silver', 'Confirmado', ''],
    ['Rafael Cardoso', '(11) 97745-6091', 1, 4, '2026-12-29', '16:00', 15, 20, 6, 14, 0, 'Cabelo · Plano White', 'Confirmado', 'Desconto 30% na sobrancelha'],
    ['Marcos Vinícius', '(11) 98551-9023', 1, 3, '2026-12-26', '10:30', 60, 85, 0, 85, 0, null, 'Concluido', ''],
    ['Rodrigo Teles', '(11) 97612-3044', 2, 1, '2026-12-26', '13:00', 40, 55, 0, 55, 0, null, 'Concluido', ''],
    ['Samuel Duarte', '(11) 96102-8877', 3, 2, '2026-12-26', '15:00', 30, 40, 0, 40, 0, null, 'Concluido', ''],
    ['Vitor Barros', '(11) 99201-7750', 1, 3, '2026-12-24', '11:00', 60, 85, 85, 0, 1, 'Cabelo + Barba · Plano Black', 'Concluido', ''],
    ['Felipe Costa', '(11) 97234-8812', 2, 1, '2026-12-23', '17:30', 40, 55, 55, 0, 1, 'Cabelo · Plano Silver', 'Concluido', ''],
    ['Henrique Souza', '(11) 98109-4472', 3, 1, '2026-12-22', '10:00', 40, 55, 55, 0, 1, 'Cabelo · Plano Black', 'Concluido', ''],
  ];

  for (const ag of agendamentosSeed) {
    db.run(
      `INSERT INTO agendamentos (
        usuario_id, cliente_nome, cliente_telefone, barbeiro_id, servico_id,
        data, horario, duracao_min, valor_original, desconto_aplicado, valor_final,
        coberto_pelo_plano, plano_utilizado, status, observacoes, criado_em
      ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...ag, nowIso]
    );
  }

  // Seed 6-month historical revenue series for AdminPro Chart.js graphs
  const historico = [
    ['2026-07', 'Jul/26', 6420, 3190, 142, 6],
    ['2026-08', 'Ago/26', 6890, 3840, 158, 9],
    ['2026-09', 'Set/26', 7150, 4490, 169, 11],
    ['2026-10', 'Out/26', 7480, 5210, 181, 12],
    ['2026-11', 'Nov/26', 8120, 5980, 198, 14],
    ['2026-12', 'Dez/26', 9240, 6750, 224, 16],
  ];

  for (const h of historico) {
    db.run(
      `INSERT INTO faturamento_historico (
        mes_referencia, mes_label, receita_avulsa, receita_assinaturas, atendimentos, novas_assinaturas
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      h
    );
  }
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  const wasmPath = resolveSqlWasmPath();
  const SQL = await initSqlJs({
    locateFile: () => wasmPath,
  });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(fileBuffer);
    createSchema(dbInstance);
  } else {
    dbInstance = new SQL.Database();
    createSchema(dbInstance);
    seedDatabase(dbInstance);
    persistDb();
  }

  return dbInstance;
}
