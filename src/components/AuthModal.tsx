import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AuthActionResult,
  CaptchaChallenge,
  connectGoogleWorkspace,
  fetchCaptchaChallenge,
  getCachedGoogleEmail,
  getCachedGoogleToken,
  loginAccount,
  loginWithGoogleAccount,
  registerAccount,
  setupGoogleSpreadsheet,
} from '../services/googleAuthClient';

export type AuthModalMode = 'login' | 'register';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthModalMode;
  contextMessage?: string | null;
  spreadsheetId?: string | null;
  spreadsheetUrl?: string | null;
  onSpreadsheetCreated?: (info: { spreadsheetId: string; spreadsheetUrl: string }) => void;
  onClose: () => void;
  onSuccess: (result: AuthActionResult, mode: AuthModalMode | 'google') => void;
}

type PendingSheetConfirmation =
  | {
      kind: 'register';
      username: string;
      email: string;
      password: string;
      captchaInput: string;
      captchaToken: string;
      googleToken: string;
      googleEmail: string | null;
    }
  | {
      kind: 'login';
      identifier: string;
      password: string;
      captchaInput: string;
      captchaToken: string;
      googleToken: string;
      googleEmail: string | null;
    }
  | {
      kind: 'google-signin';
      captchaInput?: string;
      captchaToken?: string;
      googleToken: string;
      googleEmail: string | null;
    }
  | {
      kind: 'setup-sheet';
      googleToken: string;
      googleEmail: string | null;
    };

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  contextMessage,
  spreadsheetId,
  spreadsheetUrl,
  onSpreadsheetCreated,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaInput, setCaptchaInput] = useState('');
  const [isLoadingCaptcha, setIsLoadingCaptcha] = useState(false);

  const [googleEmail, setGoogleEmail] = useState<string | null>(getCachedGoogleEmail());
  const [hasGoogleToken, setHasGoogleToken] = useState<boolean>(Boolean(getCachedGoogleToken()));

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localSheetUrl, setLocalSheetUrl] = useState<string | null>(spreadsheetUrl || null);
  const [sheetSetupSuccess, setSheetSetupSuccess] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingSheetConfirmation | null>(null);
  const captchaInputRef = useRef<HTMLInputElement | null>(null);

  const loadCaptcha = async () => {
    setIsLoadingCaptcha(true);
    try {
      const challenge = await fetchCaptchaChallenge();
      setCaptcha(challenge);
      setCaptchaInput('');
    } catch {
      setErrorMsg('Não foi possível carregar o CAPTCHA. Tente atualizar.');
    } finally {
      setIsLoadingCaptcha(false);
    }
  };

  useEffect(() => {
    setLocalSheetUrl(spreadsheetUrl || null);
  }, [spreadsheetUrl]);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrorMsg(null);
    setSheetSetupSuccess(null);
    setPendingConfirm(null);
    setPassword('');
    setLocalSheetUrl(spreadsheetUrl || null);
    setHasGoogleToken(Boolean(getCachedGoogleToken()));
    setGoogleEmail(getCachedGoogleEmail());
    loadCaptcha();
  }, [isOpen, initialMode, spreadsheetUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const switchMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setPendingConfirm(null);
    loadCaptcha();
  };

  const handleSetupSpreadsheetRequest = async () => {
    setErrorMsg(null);
    setSheetSetupSuccess(null);
    setIsConnectingGoogle(true);
    try {
      let token = getCachedGoogleToken();
      let gEmail = getCachedGoogleEmail();
      if (!token) {
        const res = await connectGoogleWorkspace();
        token = res.accessToken;
        gEmail = res.email;
        setHasGoogleToken(true);
        setGoogleEmail(gEmail);
      }
      setPendingConfirm({
        kind: 'setup-sheet',
        googleToken: token,
        googleEmail: gEmail,
      });
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('popup')
          ? 'Permita janelas pop-up no navegador para conectar sua conta Google.'
          : err?.message || 'Conexão com o Google Sheets cancelada.'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDirectGoogleSignIn = async () => {
    setErrorMsg(null);
    if (!captchaInput.trim() || !captcha?.captchaToken) {
      setErrorMsg('Complete o código CAPTCHA antes de continuar com sua conta Google.');
      captchaInputRef.current?.focus();
      return;
    }

    setIsConnectingGoogle(true);
    try {
      let token = getCachedGoogleToken();
      let gEmail = getCachedGoogleEmail();
      if (!token) {
        const res = await connectGoogleWorkspace();
        token = res.accessToken;
        gEmail = res.email;
        setHasGoogleToken(true);
        setGoogleEmail(gEmail);
      }

      setPendingConfirm({
        kind: 'google-signin',
        captchaInput: captchaInput.trim(),
        captchaToken: captcha.captchaToken,
        googleToken: token,
        googleEmail: gEmail,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível autenticar com o Google.');
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!captcha?.captchaToken || captchaInput.trim().length !== 5) {
      setErrorMsg('Digite os 5 caracteres do CAPTCHA de verificação.');
      return;
    }

    if (mode === 'register') {
      const trimmedUser = username.trim();
      const trimmedEmail = email.trim().toLowerCase();

      if (!/^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUser)) {
        setErrorMsg(
          'Nome de usuário deve ter de 3 a 30 caracteres (letras, números, ".", "_" ou "-").'
        );
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
        setErrorMsg('Informe um e-mail válido.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('A senha deve conter pelo menos 6 caracteres.');
        return;
      }

      let token = getCachedGoogleToken();
      let gEmail = getCachedGoogleEmail();

      if (!token) {
        setIsConnectingGoogle(true);
        try {
          const connected = await connectGoogleWorkspace();
          token = connected.accessToken;
          gEmail = connected.email;
          setHasGoogleToken(true);
          setGoogleEmail(gEmail);
        } catch (err: any) {
          setIsConnectingGoogle(false);
          setErrorMsg(
            err?.message?.includes('popup-closed-by-user')
              ? 'Conecte sua conta Google para salvar seu cadastro na planilha do Google Sheets.'
              : err?.message || 'Falha ao autorizar o Google Sheets. Tente novamente.'
          );
          return;
        }
        setIsConnectingGoogle(false);
      }

      setPendingConfirm({
        kind: 'register',
        username: trimmedUser,
        email: trimmedEmail,
        password,
        captchaInput: captchaInput.trim(),
        captchaToken: captcha.captchaToken,
        googleToken: token,
        googleEmail: gEmail,
      });
      return;
    }

    // Login mode
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setErrorMsg('Informe seu nome de usuário ou e-mail e a sua senha.');
      return;
    }

    let token = getCachedGoogleToken();
    let gEmail = getCachedGoogleEmail();

    if (!token) {
      setIsConnectingGoogle(true);
      try {
        const connected = await connectGoogleWorkspace();
        token = connected.accessToken;
        gEmail = connected.email;
        setHasGoogleToken(true);
        setGoogleEmail(gEmail);
      } catch {
        // Allow local login fallback if user cancels Google popup, or let them retry
        token = null;
      } finally {
        setIsConnectingGoogle(false);
      }
    }

    if (token) {
      setPendingConfirm({
        kind: 'login',
        identifier: trimmedIdentifier,
        password,
        captchaInput: captchaInput.trim(),
        captchaToken: captcha.captchaToken,
        googleToken: token,
        googleEmail: gEmail,
      });
      return;
    }

    // Direct local verification when Google Sheets wasn't connected
    setIsSubmitting(true);
    try {
      const result = await loginAccount({
        identifier: trimmedIdentifier,
        password,
        captchaInput: captchaInput.trim(),
        captchaToken: captcha.captchaToken,
        spreadsheetId,
      });
      onSuccess(result, 'login');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível fazer login.');
      loadCaptcha();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmSheetWrite = async () => {
    if (!pendingConfirm) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (pendingConfirm.kind === 'setup-sheet') {
        const res = await setupGoogleSpreadsheet(pendingConfirm.googleToken, spreadsheetId);
        setLocalSheetUrl(res.spreadsheetUrl);
        setSheetSetupSuccess('Planilha "LocStudio AI - Usuários e Logins" pronta no seu Google Drive.');
        onSpreadsheetCreated?.({
          spreadsheetId: res.spreadsheetId,
          spreadsheetUrl: res.spreadsheetUrl,
        });
        setPendingConfirm(null);
      } else if (pendingConfirm.kind === 'register') {
        const result = await registerAccount({
          username: pendingConfirm.username,
          email: pendingConfirm.email,
          password: pendingConfirm.password,
          captchaInput: pendingConfirm.captchaInput,
          captchaToken: pendingConfirm.captchaToken,
          googleToken: pendingConfirm.googleToken,
          spreadsheetId,
        });
        setPendingConfirm(null);
        onSuccess(result, 'register');
      } else if (pendingConfirm.kind === 'login') {
        const result = await loginAccount({
          identifier: pendingConfirm.identifier,
          password: pendingConfirm.password,
          captchaInput: pendingConfirm.captchaInput,
          captchaToken: pendingConfirm.captchaToken,
          googleToken: pendingConfirm.googleToken,
          spreadsheetId,
        });
        setPendingConfirm(null);
        onSuccess(result, 'login');
      } else {
        const result = await loginWithGoogleAccount({
          googleToken: pendingConfirm.googleToken,
          captchaInput: pendingConfirm.captchaInput,
          captchaToken: pendingConfirm.captchaToken,
        });
        setPendingConfirm(null);
        onSuccess(result, 'google');
      }
    } catch (err: any) {
      setPendingConfirm(null);
      if (err?.code === 'GOOGLE_TOKEN_EXPIRED') {
        setHasGoogleToken(false);
      }
      setErrorMsg(err?.message || 'Erro ao salvar e autenticar no Google Sheets.');
      loadCaptcha();
    } finally {
      setIsSubmitting(false);
    }
  };

  const effectiveSpreadsheetUrl = localSheetUrl || spreadsheetUrl || null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isSubmitting && onClose()}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto"
          >
            {/* Modal Header */}
            <div className="bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2 id="auth-modal-title" className="text-base sm:text-lg font-bold tracking-tight">
                  {mode === 'login' ? 'Entrar no LocStudio AI' : 'Criar Conta no LocStudio AI'}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {mode === 'login'
                    ? 'Acesse todas as vozes, nuances e histórico permanente.'
                    : 'Cadastre-se gratuitamente com armazenamento no Google Sheets.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Fechar janela"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 mx-5 mt-4 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => switchMode('login')}
                disabled={isSubmitting}
                className={`py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Entrar (Login)
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                disabled={isSubmitting}
                className={`py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cadastrar
              </button>
            </div>

            <div className="p-5 space-y-4">
              {contextMessage && (
                <div className="px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium leading-relaxed">
                  {contextMessage}
                </div>
              )}

              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {sheetSetupSuccess && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
                  {sheetSetupSuccess}
                </div>
              )}

              {/* Explicit Confirmation Step for Google Sheets Write */}
              {pendingConfirm ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <FileSpreadsheet className="text-emerald-600 shrink-0 mt-0.5" size={20} />
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-slate-900">
                        {pendingConfirm.kind === 'setup-sheet'
                          ? 'Confirmar criação/localização da planilha'
                          : 'Confirmar gravação no Google Sheets'}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {pendingConfirm.kind === 'setup-sheet'
                          ? 'Confirmar criação/localização da planilha "LocStudio AI - Usuários e Logins" com as abas "Cadastros" e "Logins" no seu Google Drive?'
                          : pendingConfirm.kind === 'register'
                          ? 'Deseja criar ou atualizar a planilha "LocStudio AI - Usuários e Logins" no seu Google Drive para salvar seu cadastro na aba "Cadastros" e registrar seu login na aba "Logins"?'
                          : 'Deseja consultar a aba "Cadastros" e registrar este acesso na aba "Logins" da planilha "LocStudio AI - Usuários e Logins" no seu Google Sheets?'}
                      </p>
                      {pendingConfirm.googleEmail && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Conta Google autorizada: {pendingConfirm.googleEmail}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPendingConfirm(null)}
                      disabled={isSubmitting}
                      className="flex-1 py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmSheetWrite}
                      disabled={isSubmitting}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Salvando...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={14} />
                          <span>
                            {pendingConfirm.kind === 'setup-sheet'
                              ? 'Confirmar Planilha'
                              : 'Confirmar e Salvar'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Google Sheets Connection Banner + Direct Sheet Link / Creator */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileSpreadsheet
                          size={16}
                          className={
                            effectiveSpreadsheetUrl || hasGoogleToken
                              ? 'text-emerald-600 shrink-0'
                              : 'text-slate-500 shrink-0'
                          }
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {effectiveSpreadsheetUrl
                              ? 'Planilha Google Sheets vinculada'
                              : hasGoogleToken
                              ? 'Google Sheets conectado'
                              : 'Integração Google Sheets'}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {hasGoogleToken && googleEmail
                              ? googleEmail
                              : 'Salve e reconheça usuários na sua planilha'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {effectiveSpreadsheetUrl ? (
                          <a
                            href={effectiveSpreadsheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-bold text-white shadow-xs transition-colors"
                          >
                            <span>Abrir Planilha</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={handleSetupSpreadsheetRequest}
                            disabled={isConnectingGoogle || isSubmitting}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {isConnectingGoogle
                              ? 'Conectando...'
                              : hasGoogleToken
                              ? 'Criar Planilha Agora'
                              : 'Conectar / Criar Planilha'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Credentials Form */}
                  <form onSubmit={handleSubmitForm} className="space-y-3.5">
                    {mode === 'register' ? (
                      <>
                        <div>
                          <label
                            htmlFor="reg-username"
                            className="block text-xs font-bold text-slate-700 mb-1"
                          >
                            Nome de Usuário
                          </label>
                          <div className="relative">
                            <User
                              size={15}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              id="reg-username"
                              type="text"
                              value={username}
                              onChange={(e) => setUsername(e.target.value)}
                              placeholder="ex: joao.silva"
                              autoComplete="username"
                              required
                              className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-email"
                            className="block text-xs font-bold text-slate-700 mb-1"
                          >
                            E-mail
                          </label>
                          <div className="relative">
                            <Mail
                              size={15}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              id="reg-email"
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="seu@email.com"
                              autoComplete="email"
                              required
                              className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div>
                        <label
                          htmlFor="login-identifier"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Nome de Usuário ou E-mail
                        </label>
                        <div className="relative">
                          <User
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            id="login-identifier"
                            type="text"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="usuário ou seu@email.com"
                            autoComplete="username"
                            required
                            className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Senha
                      </label>
                      <div className="relative">
                        <Lock
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Sua senha'}
                          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                          required
                          className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    {/* Visual CAPTCHA Verification */}
                    <div className="rounded-xl bg-indigo-50/50 border border-indigo-200/80 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                          <ShieldCheck size={15} className="text-indigo-600" />
                          <span>Verificação de Segurança (CAPTCHA)</span>
                        </div>
                        <button
                          type="button"
                          onClick={loadCaptcha}
                          disabled={isLoadingCaptcha}
                          className="flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer disabled:opacity-50"
                          title="Gerar novo código"
                        >
                          <RefreshCw size={12} className={isLoadingCaptcha ? 'animate-spin' : ''} />
                          <span>Novo código</span>
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <div className="h-[52px] w-full sm:w-[180px] shrink-0 bg-white rounded-lg border border-indigo-200 flex items-center justify-center overflow-hidden select-none">
                          {captcha ? (
                            <svg
                              viewBox="0 0 180 52"
                              className="w-full h-full"
                              role="img"
                              aria-label="Código CAPTCHA"
                            >
                              <rect width="180" height="52" fill="#f8fafc" />
                              {captcha.lines.map((line, i) => (
                                <line
                                  key={`l-${i}`}
                                  x1={line.x1}
                                  y1={line.y1}
                                  x2={line.x2}
                                  y2={line.y2}
                                  stroke={line.color}
                                  strokeWidth="1.2"
                                  strokeOpacity="0.35"
                                />
                              ))}
                              {captcha.dots.map((dot, i) => (
                                <circle
                                  key={`d-${i}`}
                                  cx={dot.cx}
                                  cy={dot.cy}
                                  r={dot.r}
                                  fill={dot.color}
                                  fillOpacity="0.28"
                                />
                              ))}
                              {captcha.chars.map((item, i) => (
                                <text
                                  key={`c-${i}`}
                                  x={item.x}
                                  y={item.y}
                                  fill={item.color}
                                  fontSize="24"
                                  fontWeight="800"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                  transform={`rotate(${item.rotate} ${item.x} ${item.y})`}
                                >
                                  {item.char}
                                </text>
                              ))}
                            </svg>
                          ) : (
                            <Loader2 size={18} className="animate-spin text-indigo-500" />
                          )}
                        </div>

                        <input
                          ref={captchaInputRef}
                          type="text"
                          value={captchaInput}
                          onChange={(e) => setCaptchaInput(e.target.value.toUpperCase())}
                          maxLength={5}
                          placeholder="Digite os 5 dígitos"
                          aria-label="Digite o código CAPTCHA"
                          required
                          className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono font-bold tracking-widest uppercase bg-white border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-center sm:text-left"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting || isConnectingGoogle}
                      className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting || isConnectingGoogle ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>
                            {isConnectingGoogle
                              ? 'Conectando ao Google Sheets...'
                              : mode === 'register'
                              ? 'Cadastrando...'
                              : 'Entrando...'}
                          </span>
                        </>
                      ) : (
                        <span>
                          {mode === 'register'
                            ? 'Cadastrar e Salvar no Google Sheets'
                            : 'Entrar na Conta'}
                        </span>
                      )}
                    </button>
                  </form>

                  {/* Official Sign in with Google button */}
                  <div className="relative py-1 flex items-center justify-center">
                    <div className="border-t border-slate-200 w-full" />
                    <span className="bg-white px-2.5 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                      ou acesse direto com Google
                    </span>
                    <div className="border-t border-slate-200 w-full" />
                  </div>

                  <button
                    type="button"
                    onClick={handleDirectGoogleSignIn}
                    disabled={isSubmitting || isConnectingGoogle}
                    className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-xs sm:text-sm shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                    <span>Sign in with Google</span>
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
