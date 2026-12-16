import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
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
  confirmPasswordResetWithCode,
  connectGoogleWorkspace,
  fetchCaptchaChallenge,
  getCachedGoogleToken,
  loginAccount,
  loginWithGoogleAccount,
  registerAccount,
  requestPasswordResetCode,
  resetPasswordWithGoogle,
} from '../services/googleAuthClient';

export type AuthModalMode = 'login' | 'register';
type AuthViewMode = AuthModalMode | 'forgot';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthModalMode;
  contextMessage?: string | null;
  spreadsheetId?: string | null;
  spreadsheetUrl?: string | null;
  preloadedCaptcha?: CaptchaChallenge | null;
  onConsumePreloadedCaptcha?: () => void;
  onSpreadsheetCreated?: (info: { spreadsheetId: string; spreadsheetUrl: string }) => void;
  onClose: () => void;
  onSuccess: (result: AuthActionResult, mode: AuthModalMode | 'google' | 'reset') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  contextMessage,
  spreadsheetId,
  preloadedCaptcha,
  onConsumePreloadedCaptcha,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthViewMode>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetMethod, setResetMethod] = useState<'google' | 'code'>('google');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [resetRequestNotice, setResetRequestNotice] = useState<string | null>(null);
  const [isRequestingCode, setIsRequestingCode] = useState(false);

  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaInput, setCaptchaInput] = useState('');
  const [isLoadingCaptcha, setIsLoadingCaptcha] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const captchaInputRef = useRef<HTMLInputElement | null>(null);
  const captchaReqIdRef = useRef(0);

  const loadCaptcha = async (retries = 2) => {
    const reqId = ++captchaReqIdRef.current;
    setIsLoadingCaptcha(true);
    setCaptchaError(null);

    let lastMessage = 'Não foi possível carregar o CAPTCHA.';
    const backoffMs = [400, 900];
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const challenge = await fetchCaptchaChallenge();
        if (reqId !== captchaReqIdRef.current) return;
        setCaptcha(challenge);
        setCaptchaInput('');
        setCaptchaError(null);
        setIsLoadingCaptcha(false);
        return;
      } catch (err: any) {
        if (reqId !== captchaReqIdRef.current) return;
        if (err?.message) {
          lastMessage = err.message;
        }
        if (attempt < retries) {
          const wait = backoffMs[attempt] ?? 900;
          await new Promise((resolve) => setTimeout(resolve, wait));
          continue;
        }
      }
    }

    if (reqId === captchaReqIdRef.current) {
      setCaptcha(null);
      setCaptchaError(lastMessage);
      setIsLoadingCaptcha(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrorMsg(null);
    setCaptchaError(null);
    setResetRequestNotice(null);
    setPassword('');
    setConfirmPassword('');
    setRecoveryCode('');
    setResetMethod('google');
    if (initialMode === 'register') {
      if (preloadedCaptcha) {
        captchaReqIdRef.current += 1;
        setCaptcha(preloadedCaptcha);
        setCaptchaInput('');
        setCaptchaError(null);
        setIsLoadingCaptcha(false);
        onConsumePreloadedCaptcha?.();
      } else {
        loadCaptcha();
      }
    }
  }, [isOpen, initialMode]);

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

  const switchMode = (nextMode: AuthViewMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setResetRequestNotice(null);
    setPassword('');
    setConfirmPassword('');
    if (nextMode === 'register') {
      if (preloadedCaptcha) {
        captchaReqIdRef.current += 1;
        setCaptcha(preloadedCaptcha);
        setCaptchaInput('');
        setCaptchaError(null);
        setIsLoadingCaptcha(false);
        onConsumePreloadedCaptcha?.();
      } else if (!captcha) {
        loadCaptcha();
      }
    }
  };

  const handleDirectGoogleSignIn = async () => {
    setErrorMsg(null);
    if (mode === 'register' && (!captchaInput.trim() || !captcha?.captchaToken)) {
      setErrorMsg('Complete o código CAPTCHA antes de continuar com sua conta Google.');
      captchaInputRef.current?.focus();
      return;
    }

    setIsConnectingGoogle(true);
    try {
      let token = getCachedGoogleToken();
      if (!token) {
        const res = await connectGoogleWorkspace();
        token = res.accessToken;
      }

      const result = await loginWithGoogleAccount(
        mode === 'register'
          ? {
              googleToken: token,
              captchaInput: captchaInput.trim(),
              captchaToken: captcha?.captchaToken,
            }
          : {
              googleToken: token,
            }
      );
      onSuccess(result, 'google');
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('popup')
          ? 'Permita janelas pop-up no navegador para entrar com sua conta Google.'
          : err?.message || 'Não foi possível autenticar com o Google.'
      );
      if (mode === 'register') {
        loadCaptcha();
      }
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleRequestAdminResetCode = async () => {
    setErrorMsg(null);
    setResetRequestNotice(null);

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setErrorMsg('Informe seu nome de usuário ou e-mail para solicitar um código.');
      return;
    }

    setIsRequestingCode(true);
    try {
      const res = await requestPasswordResetCode({
        identifier: trimmedIdentifier,
      });
      setResetRequestNotice(res.message);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível solicitar o código.');
    } finally {
      setIsRequestingCode(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isConnectingGoogle || isRequestingCode) return;
    setErrorMsg(null);
    setResetRequestNotice(null);

    if (mode === 'forgot') {
      const trimmedIdentifier = identifier.trim();
      if (!trimmedIdentifier) {
        setErrorMsg('Informe seu nome de usuário ou e-mail.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('A nova senha deve conter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('A confirmação de senha não confere.');
        return;
      }

      if (resetMethod === 'google') {
        let token = getCachedGoogleToken();
        if (!token) {
          setIsConnectingGoogle(true);
          try {
            const connected = await connectGoogleWorkspace();
            token = connected.accessToken;
          } catch (err: any) {
            setIsConnectingGoogle(false);
            setErrorMsg(
              err?.message?.includes('popup')
                ? 'Permita janelas pop-up para confirmar sua conta Google.'
                : err?.message || 'Verificação com Google cancelada.'
            );
            return;
          }
          setIsConnectingGoogle(false);
        }

        setIsSubmitting(true);
        try {
          const result = await resetPasswordWithGoogle({
            identifier: trimmedIdentifier,
            newPassword: password,
            googleToken: token,
          });
          onSuccess(result, 'reset');
        } catch (err: any) {
          setErrorMsg(err?.message || 'Não foi possível redefinir a senha.');
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      const trimmedCode = recoveryCode.trim().toUpperCase();
      if (trimmedCode.length !== 8) {
        setErrorMsg('Informe o código de recuperação de 8 caracteres.');
        return;
      }

      setIsSubmitting(true);
      try {
        const result = await confirmPasswordResetWithCode({
          identifier: trimmedIdentifier,
          code: trimmedCode,
          newPassword: password,
        });
        onSuccess(result, 'reset');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Não foi possível redefinir a senha.');
      } finally {
        setIsSubmitting(false);
      }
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
      if (!captcha?.captchaToken || captchaInput.trim().length !== 5) {
        setErrorMsg('Digite os 5 caracteres do CAPTCHA de verificação.');
        captchaInputRef.current?.focus();
        return;
      }

      const token = getCachedGoogleToken();
      setIsSubmitting(true);
      try {
        const result = await registerAccount({
          username: trimmedUser,
          email: trimmedEmail,
          password,
          captchaInput: captchaInput.trim(),
          captchaToken: captcha.captchaToken,
          googleToken: token,
          spreadsheetId,
        });
        onSuccess(result, 'register');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Não foi possível concluir o cadastro.');
        setCaptchaInput('');
        loadCaptcha();
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login mode (no CAPTCHA required)
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setErrorMsg('Informe seu nome de usuário ou e-mail e a sua senha.');
      return;
    }

    const token = getCachedGoogleToken();
    setIsSubmitting(true);
    try {
      const result = await loginAccount({
        identifier: trimmedIdentifier,
        password,
        googleToken: token,
        spreadsheetId,
      });
      onSuccess(result, 'login');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível fazer login.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
                  {mode === 'login'
                    ? 'Entrar no LocStudio AI'
                    : mode === 'register'
                    ? 'Criar Conta no LocStudio AI'
                    : 'Redefinir Senha'}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {mode === 'login'
                    ? 'Entre para acessar mais recursos.'
                    : mode === 'register'
                    ? 'Cadastre-se gratuitamente para ter acesso a mais recursos.'
                    : 'Confirme sua identidade para criar uma nova senha de acesso.'}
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

            {/* Tabs or Back to Login */}
            {mode === 'forgot' ? (
              <div className="px-5 pt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft size={14} />
                  <span>Voltar para Login</span>
                </button>
                <span className="text-[11px] font-semibold text-slate-400">Recuperação de conta</span>
              </div>
            ) : (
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
            )}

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

              {resetRequestNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
                  {resetRequestNotice}
                </div>
              )}

              {/* Credentials Form */}
              <form onSubmit={handleSubmitForm} className="space-y-3.5">
                    {mode === 'forgot' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => {
                              setResetMethod('google');
                              setErrorMsg(null);
                              setResetRequestNotice(null);
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              resetMethod === 'google'
                                ? 'bg-white text-indigo-700 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Via Conta Google
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetMethod('code');
                              setErrorMsg(null);
                              setResetRequestNotice(null);
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              resetMethod === 'code'
                                ? 'bg-white text-indigo-700 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Usar Código
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          {resetMethod === 'google'
                            ? 'Confirme que você é o dono do e-mail conectando a mesma conta Google do cadastro.'
                            : 'Informe o código de 8 caracteres fornecido pelo administrador ou solicite um abaixo.'}
                        </p>
                      </div>
                    )}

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

                    {mode === 'forgot' && resetMethod === 'code' && (
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label
                            htmlFor="recovery-code-input"
                            className="block text-xs font-bold text-slate-700"
                          >
                            Código de Recuperação
                          </label>
                          <button
                            type="button"
                            onClick={handleRequestAdminResetCode}
                            disabled={isRequestingCode || isSubmitting}
                            className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer disabled:opacity-50"
                          >
                            {isRequestingCode ? 'Solicitando...' : 'Solicitar código'}
                          </button>
                        </div>
                        <div className="relative">
                          <KeyRound
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            id="recovery-code-input"
                            type="text"
                            value={recoveryCode}
                            onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                            maxLength={8}
                            placeholder="Código de 8 caracteres"
                            required
                            className="w-full pl-9 pr-3 py-2.5 text-sm font-mono font-bold tracking-wider uppercase bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label
                          htmlFor="auth-password"
                          className="block text-xs font-bold text-slate-700"
                        >
                          {mode === 'forgot' ? 'Nova Senha' : 'Senha'}
                        </label>
                        {mode === 'login' && (
                          <button
                            type="button"
                            onClick={() => switchMode('forgot')}
                            className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                          >
                            Esqueci minha senha
                          </button>
                        )}
                      </div>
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
                          placeholder={
                            mode === 'register' || mode === 'forgot'
                              ? 'Mínimo 6 caracteres'
                              : 'Sua senha'
                          }
                          autoComplete={
                            mode === 'register' || mode === 'forgot'
                              ? 'new-password'
                              : 'current-password'
                          }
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

                    {mode === 'forgot' && (
                      <div>
                        <label
                          htmlFor="confirm-new-password"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Confirmar Nova Senha
                        </label>
                        <div className="relative">
                          <Lock
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            id="confirm-new-password"
                            type={showPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repita a nova senha"
                            autoComplete="new-password"
                            required
                            className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Visual CAPTCHA Verification (Registration only) */}
                    {mode === 'register' && (
                      <div className="rounded-xl bg-indigo-50/50 border border-indigo-200/80 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                            <ShieldCheck size={15} className="text-indigo-600" />
                            <span>Verificação de Segurança (CAPTCHA)</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => loadCaptcha()}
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
                            {isLoadingCaptcha && !captcha ? (
                              <Loader2 size={18} className="animate-spin text-indigo-500" />
                            ) : captcha ? (
                              <svg
                                viewBox="0 0 180 52"
                                width="180"
                                height="52"
                                className="block w-full h-full"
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
                                    strokeOpacity="0.22"
                                  />
                                ))}
                                {captcha.dots.map((dot, i) => (
                                  <circle
                                    key={`d-${i}`}
                                    cx={dot.cx}
                                    cy={dot.cy}
                                    r={dot.r}
                                    fill={dot.color}
                                    fillOpacity="0.2"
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
                                    fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                                    textAnchor="middle"
                                    transform={`rotate(${item.rotate} ${item.x} ${item.y})`}
                                  >
                                    {item.char}
                                  </text>
                                ))}
                              </svg>
                            ) : (
                              <button
                                type="button"
                                onClick={() => loadCaptcha()}
                                className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw size={12} />
                                <span>{captchaError ? 'Tentar novamente' : 'Carregar CAPTCHA'}</span>
                              </button>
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
                        {!captcha && captchaError && (
                          <p className="text-[11px] font-medium text-rose-700 leading-snug">
                            {captchaError}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting || isConnectingGoogle || isRequestingCode}
                      className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting || isConnectingGoogle ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>
                            {isConnectingGoogle
                              ? 'Conectando...'
                              : mode === 'register'
                              ? 'Cadastrando...'
                              : mode === 'forgot'
                              ? 'Redefinindo...'
                              : 'Entrando...'}
                          </span>
                        </>
                      ) : (
                        <span>
                          {mode === 'register'
                            ? 'Cadastrar'
                            : mode === 'forgot'
                            ? resetMethod === 'google'
                              ? 'Verificar Google e Redefinir Senha'
                              : 'Redefinir Senha'
                            : 'Entrar na Conta'}
                        </span>
                      )}
                    </button>
                  </form>

                  {/* Official Sign in with Google button (Login & Register views) */}
                  {mode !== 'forgot' && (
                    <>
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
