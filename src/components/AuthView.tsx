import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import type { AssinaturaAtiva, AuthStatusResponse, AuthUser } from '../types';
import { apiFetch } from '../utils/format';

interface AuthViewProps {
  pendingPlanName?: string | null;
  onAuthenticated: (token: string, user: AuthUser, assinatura: AssinaturaAtiva | null) => void;
}

type AuthTab = 'login' | 'register' | 'setup';

interface AuthPayload {
  token: string;
  user: AuthUser;
  assinaturaAtiva: AssinaturaAtiva | null;
}

export function AuthView({ pendingPlanName, onAuthenticated }: AuthViewProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [regNome, setRegNome] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regTelefone, setRegTelefone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // First-run staff claim fields
  const [setupRole, setSetupRole] = useState<'Admin' | 'AdminPro'>('AdminPro');
  const [setupNome, setSetupNome] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AuthStatusResponse>('/api/auth/status')
      .then((res) => {
        setStatus(res);
        if (!res.adminProClaimed) setSetupRole('AdminPro');
        else if (!res.adminClaimed) setSetupRole('Admin');
      })
      .catch(() => null);
  }, []);

  const hasUnclaimedStaff = Boolean(status && (!status.adminClaimed || !status.adminProClaimed));

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      onAuthenticated(res.token, res.user, res.assinaturaAtiva);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao entrar.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthPayload>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          nome: regNome,
          email: regEmail,
          telefone: regTelefone,
          password: regPassword,
        }),
      });
      onAuthenticated(res.token, res.user, res.assinaturaAtiva);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao criar conta.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupStaff = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthPayload>('/api/auth/setup-staff', {
        method: 'POST',
        body: JSON.stringify({
          role: setupRole,
          nome: setupNome || (setupRole === 'AdminPro' ? 'Diretoria Irmãos Dias' : 'Equipe Barbeiros'),
          password: setupPassword,
        }),
      });
      onAuthenticated(res.token, res.user, res.assinaturaAtiva);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao configurar acesso.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg flex-col justify-center px-4 py-16">
      <div className="border border-white/10 bg-[#141414] p-7 sm:p-9">
        <p className="text-xs font-medium text-[#C89B4D]">Barbearia Irmãos Dias</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#F5F3EF]">
          Área de Acesso
        </h1>
        <p className="mt-2 text-sm text-[#A6A29A]">
          {pendingPlanName
            ? `Entre ou crie sua conta de cliente para concluir a assinatura do ${pendingPlanName}.`
            : 'Acesso para clientes do clube, barbeiros (Admin) e proprietário (AdminPro).'}
        </p>

        {/* Tabs */}
        <div className="mt-7 flex border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
            }}
            className={`border-b-2 px-4 pb-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'login'
                ? 'border-[#C89B4D] text-[#C89B4D]'
                : 'border-transparent text-[#A6A29A] hover:text-[#F5F3EF]'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setErrorMsg(null);
            }}
            className={`border-b-2 px-4 pb-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'register'
                ? 'border-[#C89B4D] text-[#C89B4D]'
                : 'border-transparent text-[#A6A29A] hover:text-[#F5F3EF]'
            }`}
          >
            Criar Conta
          </button>
          {hasUnclaimedStaff && (
            <button
              type="button"
              onClick={() => {
                setTab('setup');
                setErrorMsg(null);
              }}
              className={`border-b-2 px-4 pb-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'setup'
                  ? 'border-[#C89B4D] text-[#C89B4D]'
                  : 'border-transparent text-[#A6A29A] hover:text-[#F5F3EF]'
              }`}
            >
              Primeiro Acesso Equipe
            </button>
          )}
        </div>

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs text-[#D6D2CA]">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="seu@email.com"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Senha
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-sm font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Verificando...' : 'Entrar'}
            </button>

            <div className="border-t border-white/8 pt-4 text-xs leading-relaxed text-[#A6A29A]">
              <p>Contas de equipe após configuração inicial:</p>
              <p className="mt-1 font-mono text-[11px] text-[#D6D2CA]">
                Admin: admin@irmaosdias.com.br · AdminPro: dono@irmaosdias.com.br
              </p>
            </div>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-nome" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Nome completo
              </label>
              <input
                id="reg-nome"
                type="text"
                required
                value={regNome}
                onChange={(e) => setRegNome(e.target.value)}
                placeholder="Ex.: João Pedro Moreira"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-xs text-[#D6D2CA]">
                E-mail
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="seu@email.com"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>
            <div>
              <label htmlFor="reg-telefone" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Telefone / WhatsApp
              </label>
              <input
                id="reg-telefone"
                type="tel"
                value={regTelefone}
                onChange={(e) => setRegTelefone(e.target.value)}
                placeholder="(11) 99999-9999"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 font-mono text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>
            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Senha (mínimo 6 caracteres)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-sm font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Criando conta...' : 'Criar conta de cliente'}
            </button>
          </form>
        )}

        {tab === 'setup' && hasUnclaimedStaff && (
          <form onSubmit={handleSetupStaff} className="mt-6 space-y-4">
            <div className="flex items-start gap-2.5 border border-[#C89B4D]/35 bg-[#1B1812] p-3.5 text-xs leading-relaxed text-[#E3DAC8]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B4D]" />
              <span>
                Defina a senha inicial da conta de gestão. Após salva, esta configuração fica
                bloqueada permanentemente e protegida no servidor.
              </span>
            </div>

            <div>
              <label htmlFor="setup-role" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Perfil para configurar
              </label>
              <select
                id="setup-role"
                value={setupRole}
                onChange={(e) => setSetupRole(e.target.value as 'Admin' | 'AdminPro')}
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF]"
              >
                {!status?.adminProClaimed && (
                  <option value="AdminPro">AdminPro · Proprietário (dono@irmaosdias.com.br)</option>
                )}
                {!status?.adminClaimed && (
                  <option value="Admin">Admin · Barbeiros e Atendentes (admin@irmaosdias.com.br)</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="setup-nome" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Nome de exibição (opcional)
              </label>
              <input
                id="setup-nome"
                type="text"
                value={setupNome}
                onChange={(e) => setSetupNome(e.target.value)}
                placeholder={setupRole === 'AdminPro' ? 'Diretoria Irmãos Dias' : 'Equipe Barbeiros'}
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>

            <div>
              <label htmlFor="setup-password" className="mb-1.5 block text-xs text-[#D6D2CA]">
                Nova senha (mínimo 6 caracteres)
              </label>
              <input
                id="setup-password"
                type="password"
                required
                minLength={6}
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Crie uma senha forte"
                className="h-11 w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 text-sm text-[#F5F3EF] placeholder:text-[#5F5B54]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-sm bg-[#C89B4D] text-sm font-semibold text-[#0D0D0D] transition-colors hover:bg-[#D6AC63] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Configurando...' : `Ativar acesso ${setupRole}`}
            </button>
          </form>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 border border-red-500/40 bg-red-950/35 p-3.5 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </section>
  );
}
