import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AdminOverviewData,
  connectGoogleWorkspace,
  deleteUserAccount,
  fetchAdminOverview,
  getCachedGoogleToken,
  issueUserRecoveryCode,
  PublicUser,
  setAdminCredentials,
  setupGoogleSpreadsheet,
  syncAllUsersToSheets,
  updateUserRole,
} from '../services/googleAuthClient';

interface AdminPanelModalProps {
  isOpen: boolean;
  currentUser: PublicUser;
  onClose: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onSpreadsheetUpdated: (info: { spreadsheetId: string; spreadsheetUrl: string }) => void;
}

type AdminTab = 'users' | 'logs' | 'access';

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onUserUpdated,
  onSpreadsheetUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [adminUsername, setAdminUsername] = useState(currentUser.username);
  const [newPassword, setNewPassword] = useState('');
  const [isSavingCreds, setIsSavingCreds] = useState(false);

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<PublicUser | null>(null);
  const [confirmSyncSheetsToken, setConfirmSyncSheetsToken] = useState<string | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);

  const [customSheetInput, setCustomSheetInput] = useState('');
  const [confirmSetupSheet, setConfirmSetupSheet] = useState<{
    token: string;
    customInput?: string;
  } | null>(null);
  const [isSettingUpSheet, setIsSettingUpSheet] = useState(false);
  const [copiedSheetLink, setCopiedSheetLink] = useState(false);
  const [issuedCodeInfo, setIssuedCodeInfo] = useState<{
    username: string;
    email: string;
    code: string;
    expiresAt: string;
  } | null>(null);
  const [copiedRecoveryCode, setCopiedRecoveryCode] = useState(false);

  const loadOverview = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao carregar dados do painel administrativo.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setAdminUsername(currentUser.username);
    setNewPassword('');
    setNoticeMsg(null);
    setConfirmDeleteUser(null);
    setConfirmSyncSheetsToken(null);
    setConfirmSetupSheet(null);
    setCustomSheetInput('');
    setIssuedCodeInfo(null);
    loadOverview();
  }, [isOpen, currentUser.username]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleToggleRole = async (target: PublicUser) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusyUserId(target.id);
    try {
      const nextRole = target.isAdmin ? 'user' : 'admin';
      const res = await updateUserRole(target.id, nextRole);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === target.id ? res.user : u)),
            }
          : prev
      );
      setNoticeMsg(
        nextRole === 'admin'
          ? `@${target.username} agora possui acesso de Administrador.`
          : `@${target.username} atualizado para usuário padrão.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao alterar permissão.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteUser) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusyUserId(confirmDeleteUser.id);
    try {
      await deleteUserAccount(confirmDeleteUser.id);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                totalUsers: Math.max(0, prev.stats.totalUsers - 1),
              },
              users: prev.users.filter((u) => u.id !== confirmDeleteUser.id),
            }
          : prev
      );
      setNoticeMsg(`Conta @${confirmDeleteUser.username} removida.`);
      setConfirmDeleteUser(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao excluir usuário.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveAdminCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsSavingCreds(true);
    try {
      const res = await setAdminCredentials({
        username: adminUsername.trim(),
        newPassword,
      });
      onUserUpdated(res.user);
      setNewPassword('');
      setNoticeMsg('Nome de usuário e senha de administrador atualizados com segurança!');
      loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao atualizar credenciais.');
    } finally {
      setIsSavingCreds(false);
    }
  };

  const handleRequestSyncAll = async () => {
    setErrorMsg(null);
    try {
      let token = getCachedGoogleToken();
      if (!token) {
        const res = await connectGoogleWorkspace();
        token = res.accessToken;
      }
      setConfirmSyncSheetsToken(token);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Autorização do Google Sheets cancelada.');
    }
  };

  const handleConfirmSyncAll = async () => {
    if (!confirmSyncSheetsToken) return;
    setIsSyncingAll(true);
    setErrorMsg(null);
    try {
      const res = await syncAllUsersToSheets(confirmSyncSheetsToken);
      onSpreadsheetUpdated({
        spreadsheetId: res.spreadsheetId,
        spreadsheetUrl: res.spreadsheetUrl,
      });
      setConfirmSyncSheetsToken(null);
      setNoticeMsg(
        `Sincronização concluída! ${res.addedUsers} novo(s) cadastro(s) enviado(s) para a planilha (${res.totalUsers} no total).`
      );
      loadOverview();
    } catch (err: any) {
      setConfirmSyncSheetsToken(null);
      setErrorMsg(err?.message || 'Erro ao sincronizar planilha do Google Sheets.');
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleRequestSetupSheet = async (customInput?: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      let token = getCachedGoogleToken();
      if (!token) {
        const res = await connectGoogleWorkspace();
        token = res.accessToken;
      }
      setConfirmSetupSheet({
        token,
        customInput: customInput?.trim() || undefined,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Autorização do Google Sheets cancelada.');
    }
  };

  const handleConfirmSetupSheet = async () => {
    if (!confirmSetupSheet) return;
    setIsSettingUpSheet(true);
    setErrorMsg(null);
    try {
      const res = await setupGoogleSpreadsheet(
        confirmSetupSheet.token,
        confirmSetupSheet.customInput
      );
      onSpreadsheetUpdated({
        spreadsheetId: res.spreadsheetId,
        spreadsheetUrl: res.spreadsheetUrl,
      });
      setConfirmSetupSheet(null);
      setCustomSheetInput('');
      setNoticeMsg(`Planilha "${res.title}" conectada e pronta! Use o botão Abrir Planilha acima.`);
      loadOverview();
    } catch (err: any) {
      setConfirmSetupSheet(null);
      setErrorMsg(err?.message || 'Erro ao localizar ou criar planilha no Google Sheets.');
    } finally {
      setIsSettingUpSheet(false);
    }
  };

  const handleCopySpreadsheetLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSheetLink(true);
      setTimeout(() => setCopiedSheetLink(false), 2500);
    } catch {
      setErrorMsg('Não foi possível copiar o link automaticamente.');
    }
  };

  const handleIssueRecoveryCode = async (userId: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusyUserId(userId);
    try {
      const res = await issueUserRecoveryCode(userId);
      setIssuedCodeInfo({
        username: res.username,
        email: res.email,
        code: res.code,
        expiresAt: res.expiresAt,
      });
      setCopiedRecoveryCode(false);
      loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao gerar código de recuperação.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCopyRecoveryCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedRecoveryCode(true);
      setTimeout(() => setCopiedRecoveryCode(false), 2500);
    } catch {
      setErrorMsg('Não foi possível copiar o código.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[155] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-panel-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-3xl bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 shrink-0">
                  <Crown size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 id="admin-panel-title" className="text-base sm:text-lg font-bold tracking-tight">
                      Painel do Administrador
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-200 border border-amber-400/40">
                      Acesso Total
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 truncate">
                    @{currentUser.username} · {currentUser.email}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={loadOverview}
                  disabled={isLoading}
                  aria-label="Atualizar dados"
                  className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                  title="Atualizar painel"
                >
                  <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar painel"
                  className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 custom-scrollbar">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-[11px] font-semibold text-slate-500">Cadastros</span>
                  <p className="text-xl font-bold text-slate-900 mt-0.5">
                    {overview?.stats.totalUsers ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
                  <span className="text-[11px] font-semibold text-amber-700">Administradores</span>
                  <p className="text-xl font-bold text-amber-900 mt-0.5">
                    {overview?.stats.adminUsers ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                  <span className="text-[11px] font-semibold text-emerald-700">Logins com Sucesso</span>
                  <p className="text-xl font-bold text-emerald-900 mt-0.5">
                    {overview?.stats.successfulLogins ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3">
                  <span className="text-[11px] font-semibold text-indigo-700">Google Sheets</span>
                  <p className="text-xs font-bold text-indigo-900 mt-1.5">
                    {overview?.sheetPreview.connected
                      ? `${overview.sheetPreview.sheetUsersCount} na planilha`
                      : overview?.spreadsheet.spreadsheetUrl
                      ? 'Planilha vinculada'
                      : 'Pronto para sincronizar'}
                  </p>
                </div>
              </div>

              {/* Google Sheets Quick Actions & Direct Link */}
              <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileSpreadsheet size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">
                        Planilha Google Sheets ("LocStudio AI - Usuários e Logins")
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {overview?.spreadsheet.spreadsheetUrl
                          ? 'Planilha ativa com as abas "Cadastros" e "Logins".'
                          : 'Ainda não criada ou vinculada. Crie agora ou cole o link de uma planilha existente.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center flex-wrap gap-2 shrink-0">
                    {!overview?.spreadsheet.spreadsheetUrl && (
                      <button
                        type="button"
                        onClick={() => handleRequestSetupSheet()}
                        disabled={isSettingUpSheet}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Criar Planilha Agora
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRequestSyncAll}
                      disabled={isSyncingAll}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Sincronizar Tudo
                    </button>
                    {overview?.spreadsheet.spreadsheetUrl && (
                      <a
                        href={overview.spreadsheet.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold"
                      >
                        <span>Abrir Planilha</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>

                {overview?.spreadsheet.spreadsheetUrl && (
                  <div className="flex items-center gap-2 bg-white rounded-lg border border-emerald-200 px-2.5 py-1.5">
                    <input
                      type="text"
                      readOnly
                      value={overview.spreadsheet.spreadsheetUrl}
                      aria-label="Link da planilha no Google Sheets"
                      className="flex-1 min-w-0 text-[11px] font-mono text-slate-600 bg-transparent outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopySpreadsheetLink(overview.spreadsheet.spreadsheetUrl!)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {copiedSheetLink ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedSheetLink ? 'Copiado!' : 'Copiar Link'}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-emerald-200/70">
                  <div className="relative flex-1 min-w-0">
                    <Link2 size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={customSheetInput}
                      onChange={(e) => setCustomSheetInput(e.target.value)}
                      placeholder="Ou cole o link / ID de uma planilha existente do Google Sheets..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRequestSetupSheet(customSheetInput)}
                    disabled={!customSheetInput.trim() || isSettingUpSheet}
                    className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-800 text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Vincular Planilha
                  </button>
                </div>
              </div>

              {confirmSetupSheet && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-slate-900">
                    {confirmSetupSheet.customInput
                      ? 'Confirmar vinculação à planilha informada?'
                      : 'Confirmar criação/localização da planilha no Google Sheets?'}
                  </p>
                  <p className="text-xs text-slate-600">
                    {confirmSetupSheet.customInput
                      ? 'As abas "Cadastros" e "Logins" serão verificadas/criadas na planilha informada para armazenar os dados do aplicativo.'
                      : 'Uma planilha chamada "LocStudio AI - Usuários e Logins" será localizada ou criada no seu Google Drive com as abas "Cadastros" e "Logins".'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmSetupSheet(null)}
                      disabled={isSettingUpSheet}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmSetupSheet}
                      disabled={isSettingUpSheet}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {isSettingUpSheet && <Loader2 size={13} className="animate-spin" />}
                      <span>Confirmar</span>
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              {noticeMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0" />
                  <span>{noticeMsg}</span>
                </div>
              )}

              {issuedCodeInfo && (
                <div className="rounded-xl border border-indigo-300 bg-indigo-50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
                      <KeyRound size={15} className="text-indigo-600" />
                      <span>Código de recuperação para @{issuedCodeInfo.username}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIssuedCodeInfo(null)}
                      className="text-indigo-400 hover:text-indigo-700 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 bg-white rounded-lg border border-indigo-200 px-3 py-2">
                    <span className="flex-1 font-mono text-base font-extrabold tracking-widest text-indigo-700">
                      {issuedCodeInfo.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyRecoveryCode(issuedCodeInfo.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-800 text-[11px] font-bold cursor-pointer"
                    >
                      {copiedRecoveryCode ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedRecoveryCode ? 'Copiado!' : 'Copiar Código'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-indigo-800">
                    Envie este código para {issuedCodeInfo.email}. Uso único, válido por 30 minutos.
                  </p>
                </div>
              )}

              {(overview?.passwordResets || []).some((r) => r.status === 'pending') && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 space-y-2">
                  <p className="text-xs font-bold text-amber-900">
                    Solicitações pendentes de redefinição de senha
                  </p>
                  <div className="space-y-1.5">
                    {(overview?.passwordResets || [])
                      .filter((r) => r.status === 'pending')
                      .map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 bg-white rounded-lg border border-amber-200 px-2.5 py-1.5"
                        >
                          <span className="text-[11px] font-semibold text-slate-800 truncate">
                            @{r.username} ({r.email})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleIssueRecoveryCode(r.userId)}
                            disabled={busyUserId === r.userId}
                            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            Gerar Código
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Confirm Sync Modal */}
              {confirmSyncSheetsToken && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-slate-900">
                    Confirmar envio de cadastros para o Google Sheets?
                  </p>
                  <p className="text-xs text-slate-600">
                    Os cadastros ainda ausentes serão adicionados à aba "Cadastros" e este acesso será registrado na aba "Logins" da planilha "LocStudio AI - Usuários e Logins".
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmSyncSheetsToken(null)}
                      disabled={isSyncingAll}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmSyncAll}
                      disabled={isSyncingAll}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {isSyncingAll && <Loader2 size={13} className="animate-spin" />}
                      <span>Confirmar Sincronização</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Confirm Delete User */}
              {confirmDeleteUser && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-rose-900">
                    Excluir conta @{confirmDeleteUser.username} ({confirmDeleteUser.email})?
                  </p>
                  <p className="text-xs text-rose-700">
                    Esta ação removerá o acesso local do usuário imediatamente.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUser(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDelete}
                      disabled={busyUserId === confirmDeleteUser.id}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirmar Exclusão
                    </button>
                  </div>
                </div>
              )}

              {/* Navigation Tabs */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'users'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users size={14} />
                  <span>Usuários ({overview?.users.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('logs')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'logs'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Activity size={14} />
                  <span>Logins ({overview?.logs.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('access')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'access'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <KeyRound size={14} />
                  <span>Minha Senha Admin</span>
                </button>
              </div>

              {/* Tab Content */}
              {isLoading && !overview ? (
                <div className="py-12 flex items-center justify-center text-slate-500 gap-2 text-xs font-semibold">
                  <Loader2 size={18} className="animate-spin text-indigo-600" />
                  <span>Carregando informações...</span>
                </div>
              ) : activeTab === 'users' ? (
                <div className="space-y-2">
                  {(overview?.users || []).length === 0 ? (
                    <p className="text-center py-8 text-xs text-slate-500">
                      Nenhum usuário cadastrado ainda.
                    </p>
                  ) : (
                    overview?.users.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">@{u.username}</span>
                            {u.isAdmin ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <ShieldCheck size={10} />
                                Admin
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                                Usuário
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700">
                              {u.authProvider === 'google' ? 'Google' : 'Senha'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {u.id !== currentUser.id && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleIssueRecoveryCode(u.id)}
                                disabled={busyUserId === u.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-[11px] font-bold text-indigo-700 cursor-pointer disabled:opacity-50"
                                title="Gerar código para redefinir senha deste usuário"
                              >
                                <KeyRound size={12} />
                                <span>Código Senha</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleRole(u)}
                                disabled={busyUserId === u.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                              >
                                <Shield size={12} />
                                <span>{u.isAdmin ? 'Tornar Usuário' : 'Tornar Admin'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUser(u)}
                                disabled={busyUserId === u.id}
                                className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer disabled:opacity-50"
                                title="Excluir usuário"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : activeTab === 'logs' ? (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
                  {(overview?.logs || []).length === 0 ? (
                    <p className="text-center py-8 text-xs text-slate-500">
                      Nenhum registro de login ainda.
                    </p>
                  ) : (
                    overview?.logs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">@{log.username}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                log.status === 'Sucesso'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {log.status}
                            </span>
                            <span className="text-[10px] font-medium text-slate-500">{log.method}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{log.email}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveAdminCredentials} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Defina ou atualize seu nome de usuário e uma senha para também poder entrar usando <strong>Usuário ou E-mail + Senha + CAPTCHA</strong> além do login com Google.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="admin-username-input" className="block text-xs font-bold text-slate-700 mb-1">
                        Nome de Usuário
                      </label>
                      <input
                        id="admin-username-input"
                        type="text"
                        value={adminUsername}
                        onChange={(e) => setAdminUsername(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-password-input" className="block text-xs font-bold text-slate-700 mb-1">
                        Nova Senha
                      </label>
                      <input
                        id="admin-password-input"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        minLength={6}
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingCreds}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSavingCreds ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                    <span>Salvar Credenciais de Administrador</span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
