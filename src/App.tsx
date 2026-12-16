/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Volume2, 
  Mic2, 
  Settings2, 
  Sparkles,
  Loader2,
  Trash2,
  History,
  Upload,
  ClipboardPaste,
  Eraser,
  FileText,
  X,
  LogIn,
  UserPlus,
  LogOut,
  Lock,
  UserCheck,
  FileSpreadsheet,
  ExternalLink,
  Crown,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AudioVisualizer } from './components/AudioVisualizer';
import { extractTextFromFile } from './utils/documentParser';
import { Language, LANGUAGES } from './data/languages';
import { LanguageSelector } from './components/LanguageSelector';
import { NuanceSticker, VoiceGenderSticker } from './components/NuanceSticker';
import { AuthModal, AuthModalMode } from './components/AuthModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import {
  AuthActionResult,
  CaptchaChallenge,
  connectGoogleWorkspace,
  fetchSessionMe,
  getCachedGoogleToken,
  GuestUsage,
  initGoogleAuthListener,
  logoutAccount,
  PublicUser,
  syncSessionToGoogleSheets,
} from './services/googleAuthClient';
import aiVoiceoverBg from './assets/images/ai_voiceover_studio_1796775570382.jpg';

const GUEST_FEMALE_VOICE_ID = 'ana';
const GUEST_MALE_VOICE_ID = 'ricardo';
const GUEST_NUANCE_ID = 'neutral';
const GUEST_MAX_GENERATIONS = 2;

// Types
interface VoiceProfile {
  id: string;
  name: string;
  gender: 'Masculino' | 'Feminino';
  baseVoice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  description: string;
}

interface Nuance {
  id: string;
  label: string;
  prompt: string;
}

interface ToneOption {
  level: number;
  label: string;
  shortLabel: string;
  description: string;
  promptInstruction: string;
}

const TONE_OPTIONS: ToneOption[] = [
  {
    level: 1,
    label: 'Mais Sério',
    shortLabel: '1 - Sério',
    description: 'Tom grave, sóbrio, formal e pausado.',
    promptInstruction: 'Ajuste a tonalidade da voz para um tom mais sério, sóbrio, formal e contido.'
  },
  {
    level: 2,
    label: 'Equilibrado',
    shortLabel: '2 - Médio',
    description: 'Tom de voz natural, equilibrado e padrão.',
    promptInstruction: 'Mantenha a tonalidade da voz natural e equilibrada.'
  },
  {
    level: 3,
    label: 'Mais Animado',
    shortLabel: '3 - Animado',
    description: 'Tom vívido, vibrante, enérgico e com brilho.',
    promptInstruction: 'Ajuste a tonalidade da voz para um tom mais animado, vibrante, enérgico e pra cima.'
  }
];

interface GeneratedAudio {
  id: string;
  text: string;
  voiceName: string;
  nuanceLabel: string;
  toneLabel?: string;
  url: string;
  type: string;
  timestamp: number;
}

const VOICES: VoiceProfile[] = [
  { id: 'ana', name: 'Ana', gender: 'Feminino', baseVoice: 'Kore', description: 'Voz clara e profissional' },
  { id: 'julia', name: 'Júlia', gender: 'Feminino', baseVoice: 'Zephyr', description: 'Voz suave e acolhedora' },
  { id: 'marina', name: 'Marina', gender: 'Feminino', baseVoice: 'Puck', description: 'Voz jovem e enérgica' },
  { id: 'ricardo', name: 'Ricardo', gender: 'Masculino', baseVoice: 'Fenrir', description: 'Voz profunda e autoritária' },
  { id: 'gabriel', name: 'Gabriel', gender: 'Masculino', baseVoice: 'Charon', description: 'Voz equilibrada e versátil' },
  // Adding more variations to reach "dozens" or at least a good variety
  { id: 'beatriz', name: 'Beatriz', gender: 'Feminino', baseVoice: 'Kore', description: 'Voz sofisticada' },
  { id: 'carla', name: 'Carla', gender: 'Feminino', baseVoice: 'Zephyr', description: 'Voz calma' },
  { id: 'daniela', name: 'Daniela', gender: 'Feminino', baseVoice: 'Puck', description: 'Voz dinâmica' },
  { id: 'eduardo', name: 'Eduardo', gender: 'Masculino', baseVoice: 'Fenrir', description: 'Voz séria' },
  { id: 'fabio', name: 'Fábio', gender: 'Masculino', baseVoice: 'Charon', description: 'Voz amigável' },
  { id: 'helena', name: 'Helena', gender: 'Feminino', baseVoice: 'Kore', description: 'Voz expressiva' },
  { id: 'isabela', name: 'Isabela', gender: 'Feminino', baseVoice: 'Zephyr', description: 'Voz doce' },
  { id: 'lucas', name: 'Lucas', gender: 'Masculino', baseVoice: 'Fenrir', description: 'Voz firme' },
  { id: 'marcos', name: 'Marcos', gender: 'Masculino', baseVoice: 'Charon', description: 'Voz natural' },
  { id: 'paulo', name: 'Paulo', gender: 'Masculino', baseVoice: 'Puck', description: 'Voz vibrante' },
  { id: 'renata', name: 'Renata', gender: 'Feminino', baseVoice: 'Kore', description: 'Voz clara' },
  { id: 'sofia', name: 'Sofia', gender: 'Feminino', baseVoice: 'Zephyr', description: 'Voz gentil' },
  { id: 'thiago', name: 'Thiago', gender: 'Masculino', baseVoice: 'Fenrir', description: 'Voz marcante' },
  { id: 'vitor', name: 'Vitor', gender: 'Masculino', baseVoice: 'Charon', description: 'Voz amigável' },
  { id: 'aline', name: 'Aline', gender: 'Feminino', baseVoice: 'Puck', description: 'Voz animada' },
  { id: 'bruno', name: 'Bruno', gender: 'Masculino', baseVoice: 'Fenrir', description: 'Voz robusta' },
  { id: 'camila', name: 'Camila', gender: 'Feminino', baseVoice: 'Kore', description: 'Voz executiva' },
  { id: 'diego', name: 'Diego', gender: 'Masculino', baseVoice: 'Charon', description: 'Voz comunicativa' },
  { id: 'elisa', name: 'Elisa', gender: 'Feminino', baseVoice: 'Zephyr', description: 'Voz serena' },
  { id: 'fernando', name: 'Fernando', gender: 'Masculino', baseVoice: 'Fenrir', description: 'Voz grave' },
  { id: 'giovana', name: 'Giovana', gender: 'Feminino', baseVoice: 'Puck', description: 'Voz expressiva' },
  { id: 'hugo', name: 'Hugo', gender: 'Masculino', baseVoice: 'Charon', description: 'Voz tranquila' },
];

const NUANCES: Nuance[] = [
  { id: 'neutral', label: 'Neutro', prompt: 'Fale de forma natural e equilibrada.' },
  { id: 'animated', label: 'Animado', prompt: 'Fale no estilo de locução profissional para festas, baladas e eventos: voz extremamente animada, efervescente, vibrante, com ritmo dinâmico, tom festivo e contagiante.' },
  { id: 'happy', label: 'Alegre', prompt: 'Fale de forma muito alegre, entusiasmada e vibrante.' },
  { id: 'energetic', label: 'Alto Astral', prompt: 'Fale com muita energia, motivação e empolgação.' },
  { id: 'excited', label: 'Empolgado', prompt: 'Fale de forma extremamente empolgada, rápida e contagiante, como se estivesse dando uma notícia maravilhosa.' },
  { id: 'serious', label: 'Sério', prompt: 'Fale de forma séria, formal e profissional.' },
  { id: 'calm', label: 'Calmo', prompt: 'Fale de forma calma, relaxada e tranquila.' },
  { id: 'whisper', label: 'Sussurro', prompt: 'Fale quase sussurrando, de forma íntima e baixa.' },
  { id: 'sad', label: 'Triste', prompt: 'Fale de forma triste, melancólica e com tom baixo.' },
  { id: 'angry', label: 'Irritado', prompt: 'Fale com um tom de irritação e impaciência.' },
];

const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

const addWavHeader = (pcmData: Uint8Array, sampleRate: number = 24000): Blob => {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  
  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // file length
  view.setUint32(4, 36 + pcmData.length, true);
  // RIFF type
  writeString(view, 8, 'WAVE');
  // format chunk identifier
  writeString(view, 12, 'fmt ');
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (1 is PCM)
  view.setUint16(20, 1, true);
  // channel count (1 for mono)
  view.setUint16(22, 1, true);
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, sampleRate * 2, true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, 2, true);
  // bits per sample
  view.setUint16(34, 16, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, pcmData.length, true);

  return new Blob([header, pcmData], { type: 'audio/wav' });
};

export default function App() {
  const [text, setText] = useState('');
  const [bgImageError, setBgImageError] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(LANGUAGES[0]);
  const [selectedVoice, setSelectedVoice] = useState<VoiceProfile>(VOICES[0]);
  const [genderFilter, setGenderFilter] = useState<'Feminino' | 'Masculino'>('Feminino');
  const [selectedNuance, setSelectedNuance] = useState<Nuance>(NUANCES[0]);
  const [selectedTone, setSelectedTone] = useState<ToneOption>(TONE_OPTIONS[1]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [currentAudio, setCurrentAudio] = useState<GeneratedAudio | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [history, setHistory] = useState<GeneratedAudio[]>([]);
  
  const [status, setStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);

  // Auth & Guest Usage State
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [guestUsage, setGuestUsage] = useState<GuestUsage>({
    used: 0,
    limit: GUEST_MAX_GENERATIONS,
  });
  const [spreadsheetMeta, setSpreadsheetMeta] = useState<{
    spreadsheetId: string | null;
    spreadsheetUrl: string | null;
  }>({ spreadsheetId: null, spreadsheetUrl: null });
  const [googleTokenReady, setGoogleTokenReady] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [preloadedCaptcha, setPreloadedCaptcha] = useState<CaptchaChallenge | null>(null);
  const [authContextMessage, setAuthContextMessage] = useState<string | null>(null);
  const [authBannerNotice, setAuthBannerNotice] = useState<string | null>(null);
  const [pendingSyncConfirmToken, setPendingSyncConfirmToken] = useState<string | null>(null);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);

  // Text box actions state & refs
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [textActionNotice, setTextActionNotice] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playerSectionRef = useRef<HTMLElement | null>(null);
  const shouldScrollToResultRef = useRef(false);

  useEffect(() => {
    let active = true;

    const unsubscribeGoogle = initGoogleAuthListener((connected) => {
      if (active) {
        setGoogleTokenReady(connected);
      }
    });

    const loadSession = async () => {
      try {
        const session = await fetchSessionMe();
        if (!active) return;
        setCurrentUser(session.user);
        setGuestUsage(session.guestUsage || { used: 0, limit: GUEST_MAX_GENERATIONS });
        if (session.captcha) {
          setPreloadedCaptcha(session.captcha);
        }
        setSpreadsheetMeta({
          spreadsheetId: session.user?.spreadsheetId || session.spreadsheet?.spreadsheetId || null,
          spreadsheetUrl: session.user?.spreadsheetUrl || session.spreadsheet?.spreadsheetUrl || null,
        });
      } catch {
        // Fallback if backend isn't running (static build)
      } finally {
        if (active) {
          setIsCheckingAuth(false);
        }
      }
    };

    loadSession();

    return () => {
      active = false;
      unsubscribeGoogle();
    };
  }, []);

  useEffect(() => {
    if (!authBannerNotice) return;
    const timer = setTimeout(() => setAuthBannerNotice(null), 9000);
    return () => clearTimeout(timer);
  }, [authBannerNotice]);

  useEffect(() => {
    if (!currentUser) {
      // Enforce guest voice & nuance restrictions whenever logged out
      if (
        selectedVoice.id !== GUEST_FEMALE_VOICE_ID &&
        selectedVoice.id !== GUEST_MALE_VOICE_ID
      ) {
        const fallback =
          genderFilter === 'Masculino'
            ? VOICES.find((v) => v.id === GUEST_MALE_VOICE_ID) || VOICES[0]
            : VOICES.find((v) => v.id === GUEST_FEMALE_VOICE_ID) || VOICES[0];
        setSelectedVoice(fallback);
      }
      if (selectedNuance.id !== GUEST_NUANCE_ID) {
        setSelectedNuance(NUANCES[0]);
      }
    }
  }, [currentUser, genderFilter, selectedVoice.id, selectedNuance.id]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!textActionNotice) return;
    const timer = setTimeout(() => setTextActionNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [textActionNotice]);

  useEffect(() => {
    if (audioRef.current && currentAudio) {
      console.log('Carregando novo áudio:', currentAudio.url);
      audioRef.current.load();
    }
  }, [currentAudio]);

  useEffect(() => {
    if (!currentAudio || !shouldScrollToResultRef.current) return;
    shouldScrollToResultRef.current = false;

    const timer = setTimeout(() => {
      playerSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }, 120);

    return () => clearTimeout(timer);
  }, [currentAudio]);

  const handleClearText = () => {
    setText('');
    setUploadedFileName(null);
    setTextActionNotice(null);
    textareaRef.current?.focus();
  };

  const handleTextareaResizeStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    e.preventDefault();
    const startY = e.clientY;
    const startHeight = textarea.getBoundingClientRect().height;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const nextHeight = Math.min(700, Math.max(120, Math.round(startHeight + deltaY)));
      textarea.style.height = `${nextHeight}px`;
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const handlePasteText = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        textareaRef.current?.focus();
        setTextActionNotice({
          type: 'info',
          message: 'Use Ctrl+V (ou Cmd+V) na caixa de texto para colar.',
        });
        return;
      }

      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        setTextActionNotice({
          type: 'info',
          message: 'A área de transferência está vazia.',
        });
        return;
      }

      const el = textareaRef.current;
      if (el) {
        const start = el.selectionStart ?? text.length;
        const end = el.selectionEnd ?? text.length;
        const nextText = text.slice(0, start) + clipText + text.slice(end);
        setText(nextText);
        requestAnimationFrame(() => {
          el.focus();
          const newCursor = start + clipText.length;
          el.setSelectionRange(newCursor, newCursor);
        });
      } else {
        setText((prev) => (prev ? `${prev}\n${clipText}` : clipText));
      }

      setTextActionNotice({
        type: 'success',
        message: 'Texto colado da área de transferência.',
      });
    } catch {
      textareaRef.current?.focus();
      setTextActionNotice({
        type: 'info',
        message: 'Permissão negada pelo navegador. Pressione Ctrl+V (ou Cmd+V) para colar.',
      });
    }
  };

  const processUploadedFile = async (file: File) => {
    setIsUploadingFile(true);
    setTextActionNotice(null);
    try {
      const extracted = await extractTextFromFile(file);
      setText(extracted);
      setUploadedFileName(file.name);
      setTextActionNotice({
        type: 'success',
        message: `Arquivo "${file.name}" importado com sucesso (${extracted.length} caracteres).`,
      });
      textareaRef.current?.focus();
    } catch (err: any) {
      setTextActionNotice({
        type: 'error',
        message: err?.message || 'Não foi possível ler o arquivo selecionado.',
      });
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const openAuthPopup = (mode: AuthModalMode, message?: string) => {
    setAuthModalMode(mode);
    setAuthContextMessage(message || null);
    setAuthModalOpen(true);
    setIsMobileMenuOpen(false);
  };

  const handleAuthSuccess = (
    result: AuthActionResult,
    mode: AuthModalMode | 'google' | 'reset'
  ) => {
    setCurrentUser(result.user);
    setGoogleTokenReady(Boolean(getCachedGoogleToken()));
    if (result.spreadsheetId || result.spreadsheetUrl) {
      setSpreadsheetMeta({
        spreadsheetId: result.spreadsheetId || result.user.spreadsheetId || null,
        spreadsheetUrl: result.spreadsheetUrl || result.user.spreadsheetUrl || null,
      });
    }
    setAuthModalOpen(false);
    setAuthContextMessage(null);
    setErrorMsg(null);

    if (mode === 'reset') {
      setAuthBannerNotice(
        `Senha redefinida com sucesso para @${result.user.username}! Você já está conectado.`
      );
    } else if (mode === 'register') {
      setAuthBannerNotice(
        result.syncedToSheets
          ? `Bem-vindo(a), @${result.user.username}! Cadastro salvo no Google Sheets e todos os recursos liberados.`
          : `Bem-vindo(a), @${result.user.username}! Conta criada com todos os recursos liberados.`
      );
    } else if (result.recognizedFromSheets) {
      setAuthBannerNotice(
        `Bem-vindo(a) de volta, @${result.user.username}! Usuário reconhecido via Google Sheets.`
      );
    } else {
      setAuthBannerNotice(
        `Login confirmado para @${result.user.username}. Todos os recursos estão liberados.`
      );
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAccount();
    } catch {
      // Ignore logout network errors and reset UI state cleanly
    }
    setCurrentUser(null);
    setGoogleTokenReady(false);
    setAdminPanelOpen(false);
    setIsMobileMenuOpen(false);
    history.forEach((item) => URL.revokeObjectURL(item.url));
    setHistory([]);
    setGenderFilter('Feminino');
    setSelectedVoice(VOICES.find((v) => v.id === GUEST_FEMALE_VOICE_ID) || VOICES[0]);
    setSelectedNuance(NUANCES[0]);
    setAuthBannerNotice('Você saiu da sua conta. Modo visitante ativado.');
  };

  const handleRequestGoogleSync = async () => {
    try {
      let token = getCachedGoogleToken();
      if (!token) {
        const connected = await connectGoogleWorkspace();
        token = connected.accessToken;
        setGoogleTokenReady(true);
      }
      setPendingSyncConfirmToken(token);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Conexão com o Google Sheets cancelada.');
    }
  };

  const handleConfirmGoogleSync = async () => {
    if (!pendingSyncConfirmToken) return;
    setIsSyncingSheets(true);
    try {
      const result = await syncSessionToGoogleSheets(pendingSyncConfirmToken);
      setCurrentUser(result.user);
      setSpreadsheetMeta({
        spreadsheetId: result.spreadsheetId || result.user.spreadsheetId || null,
        spreadsheetUrl: result.spreadsheetUrl || result.user.spreadsheetUrl || null,
      });
      setPendingSyncConfirmToken(null);
      setAuthBannerNotice('Conta e histórico de login sincronizados com o Google Sheets!');
    } catch (err: any) {
      setPendingSyncConfirmToken(null);
      setErrorMsg(err?.message || 'Erro ao sincronizar com o Google Sheets.');
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const isGuestMode = !currentUser;
  const isVoiceAllowedForGuest = (voice: VoiceProfile) =>
    voice.id === GUEST_FEMALE_VOICE_ID || voice.id === GUEST_MALE_VOICE_ID;
  const isNuanceAllowedForGuest = (nuance: Nuance) => nuance.id === GUEST_NUANCE_ID;
  const guestRemainingGenerations = Math.max(0, guestUsage.limit - guestUsage.used);

  const generateAudio = async () => {
    if (!text.trim()) return;

    if (isGuestMode && guestUsage.used >= guestUsage.limit) {
      openAuthPopup(
        'register',
        'Você atingiu o limite de 2 gerações de áudio do modo visitante. Crie sua conta ou faça login para gerar áudios ilimitados!'
      );
      return;
    }

    setIsGenerating(true);
    setStatus('Iniciando geração vocal...');
    setErrorMsg(null);
    setIsQuotaExceeded(false);
    try {
      setStatus('Gerando locução com IA...');

      let base64Audio: string | undefined;
      const staticApiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();

      if (staticApiKey) {
        const styleParts: string[] = [];
        if (selectedLanguage.instruction) styleParts.push(selectedLanguage.instruction);
        if (selectedNuance.prompt) styleParts.push(selectedNuance.prompt);
        if (selectedTone.promptInstruction) styleParts.push(selectedTone.promptInstruction);
        const styleDescription = styleParts.join('. ');

        const partObj: { text: string; speechMetadata?: { style?: string } } = {
          text: text.trim(),
        };
        if (styleDescription) {
          partObj.speechMetadata = { style: styleDescription };
        }

        const geminiResponse = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': staticApiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [partObj],
                },
              ],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: selectedVoice.baseVoice || 'Puck',
                    },
                  },
                },
              },
            }),
          }
        );

        if (!geminiResponse.ok) {
          const errorData = await geminiResponse.json().catch(() => ({}));
          const apiMsg = errorData?.error?.message || `Erro HTTP ${geminiResponse.status}`;
          const apiStatus = errorData?.error?.status ? ` (${errorData.error.status})` : '';
          throw new Error(`${apiMsg}${apiStatus}`);
        }

        setStatus('Decodificando áudio da voz...');
        const geminiData = await geminiResponse.json();
        base64Audio = geminiData?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (isGuestMode) {
          setGuestUsage((prev) => ({
            ...prev,
            used: Math.min(prev.limit, prev.used + 1),
          }));
        }
      } else {
        const response = await fetch('/api/generate-speech', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text,
            voiceName: selectedVoice.baseVoice,
            nuancePrompt: selectedNuance.prompt,
            tonePrompt: selectedTone.promptInstruction,
            languageInstruction: selectedLanguage.instruction,
          }),
        });

        if (!response.ok) {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const errorData = await response.json().catch(() => ({}));
            if (response.status === 403 && errorData?.code === 'GUEST_LIMIT_REACHED') {
              setGuestUsage(
                errorData.guestUsage || {
                  used: GUEST_MAX_GENERATIONS,
                  limit: GUEST_MAX_GENERATIONS,
                }
              );
              openAuthPopup(
                'register',
                'Você atingiu o limite de 2 gerações de áudio no modo visitante. Faça cadastro ou login para continuar!'
              );
              return;
            }
            throw new Error(errorData.error || `Erro HTTP ${response.status}`);
          }
          if (response.status === 404 || response.status === 405) {
            throw new Error(
              'Servidor backend não encontrado e a variável VITE_GEMINI_API_KEY não foi configurada no build estático (GitHub Pages).'
            );
          }
          throw new Error(`Erro HTTP ${response.status}`);
        }

        setStatus('Decodificando áudio da voz...');
        const data = await response.json();
        base64Audio = data.audioBase64;
        if (data.guestUsage) {
          setGuestUsage(data.guestUsage);
        }
      }

      if (!base64Audio) {
        throw new Error('A resposta do servidor não contém dados de áudio.');
      }

      const cleanBase64 = base64Audio.replace(/\s/g, '');
      const binaryString = atob(cleanBase64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Check if WAV header (RIFF) already present
      const isRiffHeader = bytes.length >= 4 &&
        bytes[0] === 0x52 && // 'R'
        bytes[1] === 0x49 && // 'I'
        bytes[2] === 0x46 && // 'F'
        bytes[3] === 0x46;   // 'F'

      let rawVoiceBlob: Blob;
      if (isRiffHeader) {
        rawVoiceBlob = new Blob([bytes], { type: 'audio/wav' });
      } else {
        rawVoiceBlob = addWavHeader(bytes, 24000);
      }

      if (rawVoiceBlob.size < 100) {
        throw new Error('O áudio retornado parece estar vazio ou corrompido.');
      }

      const audioUrl = URL.createObjectURL(rawVoiceBlob);

      const newAudio: GeneratedAudio = {
        id: Math.random().toString(36).substring(2, 11),
        text: text,
        voiceName: selectedVoice.name,
        nuanceLabel: selectedNuance.label,
        toneLabel: selectedTone.label,
        url: audioUrl,
        type: 'audio/wav',
        timestamp: Date.now(),
      };

      shouldScrollToResultRef.current = true;
      setCurrentAudio(newAudio);
      if (!isGuestMode) {
        setHistory(prev => [newAudio, ...prev]);
      }
      setIsPlaying(false);
      setStatus('Pronto!');
    } catch (error: any) {
      console.error('Erro ao gerar áudio:', error);
      let errorMessage = 'Erro desconhecido';

      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'object' && error !== null) {
        errorMessage = JSON.stringify(error);
      } else {
        errorMessage = String(error);
      }

      setStatus('Erro na geração');

      if (errorMessage.includes('RESOURCE_EXHAUSTED') || errorMessage.includes('429')) {
        setIsQuotaExceeded(true);
        setErrorMsg('Limite de cota excedido (Quota Exceeded). O Gemini API gratuito possui limites de requisições por minuto. Por favor, aguarde de 1 a 2 minutos antes de tentar novamente.');
      } else {
        setErrorMsg(`Ocorreu um erro ao gerar o áudio: ${errorMessage}`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play().then(() => {
          setIsPlaying(true);
        }).catch(error => {
          console.error("Playback failed:", error);
          setIsPlaying(false);
        });
      }
    }
  };

  const downloadAudio = () => {
    if (currentAudio) {
      const link = document.createElement('a');
      link.href = currentAudio.url;
      const ext = currentAudio.type?.includes('wav') ? 'wav' : 'mp3';
      link.download = `studio-tts-${currentAudio.id}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleShare = async () => {
    if (!currentAudio) return;
    const shareText = `Ouça o áudio gerado com "${currentAudio.voiceName}" (${currentAudio.nuanceLabel}):\n"${currentAudio.text.slice(0, 100)}..."`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'LocStudio AI',
          text: shareText,
          url: window.location.href,
        });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${window.location.href}\n\n${shareText}`);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch (clipboardErr) {
      console.error('Clipboard copy failed:', clipboardErr);
    }
  };

  const clearHistory = () => {
    history.forEach(item => URL.revokeObjectURL(item.url));
    setHistory([]);
    setCurrentAudio(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-indigo-100 relative">
      {/* Semi-transparent subtle studio acoustic texture on the white background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.07] overflow-hidden"
      >
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="locstudio-bg-texture"
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="4" cy="4" r="1.2" fill="#312e81" />
              <circle cx="20" cy="20" r="1.2" fill="#312e81" />
              <path
                d="M0 16 H32 M16 0 V32"
                stroke="#4338ca"
                strokeWidth="0.5"
                strokeOpacity="0.35"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#locstudio-bg-texture)" />
        </svg>
      </div>

      {/* Header with Top Bar (Brand + Mobile Menu Trigger) and AI Voiceover Subtitle Backdrop */}
      <header className="relative z-10 w-full text-white">
        {/* Top Bar */}
        <div className="bg-slate-950 border-b border-white/10 relative z-20">
          <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 md:py-3.5 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 md:gap-3 shrink-0 min-w-0">
              <div className="bg-indigo-600 p-1.5 md:p-2 rounded-xl shadow-lg shadow-indigo-500/25 shrink-0">
                <Mic2 className="text-white w-4 h-4 md:w-5 md:h-5" />
              </div>
              <h1 className="text-sm min-[380px]:text-base md:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                LocStudio AI
              </h1>
            </div>

            {/* Right Auth Controls + Mobile 2-line Drawer Button */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {isCheckingAuth ? (
                <div className="h-8 w-24 rounded-lg bg-white/10 animate-pulse" aria-hidden="true" />
              ) : currentUser ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div
                    className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold text-white max-w-[130px] sm:max-w-[220px] ${
                      currentUser.isAdmin
                        ? 'bg-amber-500/15 border-amber-400/40'
                        : 'bg-white/10 border-white/15'
                    }`}
                    title={`Conectado como @${currentUser.username} (${currentUser.email})${
                      currentUser.isAdmin ? ' — Administrador (Acesso Total)' : ''
                    }`}
                  >
                    {currentUser.isAdmin ? (
                      <Crown size={14} className="text-amber-300 shrink-0" />
                    ) : (
                      <UserCheck size={14} className="text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">@{currentUser.username}</span>
                    {currentUser.isAdmin && (
                      <span className="hidden md:inline-flex px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[10px] font-bold shrink-0">
                        Admin
                      </span>
                    )}
                  </div>

                  {currentUser.isAdmin && (
                    <button
                      type="button"
                      onClick={() => setAdminPanelOpen(true)}
                      className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] sm:text-xs font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
                      title="Abrir Painel do Administrador (Acesso Total)"
                    >
                      <ShieldCheck size={13} className="shrink-0" />
                      <span className="hidden sm:inline">Painel Admin</span>
                      <span className="sm:hidden">Admin</span>
                    </button>
                  )}

                  {spreadsheetMeta.spreadsheetUrl ? (
                    <a
                      href={spreadsheetMeta.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
                      title="Abrir planilha de Cadastros e Logins no Google Sheets"
                    >
                      <FileSpreadsheet size={13} className="shrink-0" />
                      <span className="hidden min-[420px]:inline">Planilha</span>
                      <ExternalLink size={11} className="shrink-0" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestGoogleSync}
                      className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/30 text-indigo-100 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      title="Sincronizar conta e logins com Google Sheets"
                    >
                      <FileSpreadsheet size={13} className="shrink-0" />
                      <span className="hidden min-[420px]:inline">
                        {googleTokenReady ? 'Sincronizar Sheets' : 'Conectar Sheets'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 hover:text-white text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                    title="Fazer logoff"
                  >
                    <LogOut size={13} className="shrink-0" />
                    <span>Sair</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthPopup('login')}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <LogIn size={13} className="shrink-0" />
                    <span>Entrar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthPopup('register')}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold shadow-md shadow-indigo-600/25 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus size={13} className="shrink-0" />
                    <span>Cadastrar</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Abrir menu"
                aria-expanded={isMobileMenuOpen}
                className="md:hidden flex items-center justify-center p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="8.5" x2="20" y2="8.5" />
                  <line x1="4" y1="15.5" x2="20" y2="15.5" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Subtitle area with AI voiceover studio image backdrop */}
        <div className="relative w-full bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 pt-8 pb-24 md:pt-14 md:pb-32 px-6 overflow-hidden border-b border-indigo-900/50">
          {!bgImageError && (
            <img
              src={aiVoiceoverBg}
              alt="Inteligência artificial realizando locução em estúdio de gravação"
              referrerPolicy="no-referrer"
              onError={() => setBgImageError(true)}
              className="absolute inset-0 w-full h-full min-w-full min-h-full max-w-none object-cover object-[72%_26%] sm:object-[68%_28%]"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-slate-950/60 via-slate-950/35 to-slate-950/30 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/55 pointer-events-none"
            aria-hidden="true"
          />

          <div className="max-w-5xl mx-auto relative z-10 text-center">
            <p className="text-white text-lg sm:text-xl md:text-2xl max-w-2xl mx-auto font-semibold tracking-tight leading-snug drop-shadow-md [text-wrap:balance]">
              Locuções Avançadas com Inteligência Artificial
            </p>
          </div>
        </div>
      </header>

      {/* Main Central Container overlapping the background */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 -mt-16 sm:-mt-20 relative z-20 grid grid-cols-1 lg:grid-cols-3 lg:items-start gap-8 pb-16">
        {/* Input Section */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div className="flex items-center gap-2 text-gray-700 font-semibold">
                  <Sparkles size={18} className="text-indigo-500 shrink-0" />
                  <h2>Texto para Transcrição</h2>
                </div>

                {/* Textbox Quick Actions: Upload TXT/DOC, Paste, Clear */}
                <div className="w-full sm:w-auto flex flex-nowrap items-center gap-1 sm:gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.doc,.docx,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingFile || isGenerating}
                    className="flex-1 sm:flex-initial min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 text-[10px] min-[375px]:text-[11px] sm:text-xs font-semibold whitespace-nowrap text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-lg transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                    title="Importar texto de arquivo .txt, .doc ou .docx"
                  >
                    {isUploadingFile ? (
                      <Loader2 size={13} className="animate-spin shrink-0" />
                    ) : (
                      <Upload size={13} className="shrink-0" />
                    )}
                    <span className="truncate">{isUploadingFile ? 'Lendo...' : 'Upload TXT/DOC'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePasteText}
                    disabled={isGenerating}
                    className="flex-1 sm:flex-initial min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 text-[10px] min-[375px]:text-[11px] sm:text-xs font-semibold whitespace-nowrap text-gray-700 bg-gray-100 hover:bg-gray-200/80 border border-gray-200 rounded-lg transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                    title="Colar texto da área de transferência"
                  >
                    <ClipboardPaste size={13} className="shrink-0" />
                    <span>Colar</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearText}
                    disabled={!text || isGenerating}
                    className="flex-1 sm:flex-initial min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 text-[10px] min-[375px]:text-[11px] sm:text-xs font-semibold whitespace-nowrap text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 rounded-lg transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="Apagar todo o texto"
                  >
                    <Eraser size={13} className="shrink-0" />
                    <span>Apagar</span>
                  </button>
                </div>
              </div>

              {authBannerNotice && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2 flex-wrap"
                >
                  <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
                    <span>{authBannerNotice}</span>
                    {spreadsheetMeta.spreadsheetUrl && (
                      <a
                        href={spreadsheetMeta.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold whitespace-nowrap shadow-xs transition-colors"
                      >
                        <FileSpreadsheet size={12} />
                        <span>Abrir Planilha</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthBannerNotice(null)}
                    className="text-emerald-600 hover:text-emerald-900 shrink-0 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </motion.div>
              )}

              {errorMsg && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className={`mb-4 p-4 rounded-xl border flex flex-col gap-2 ${
                    isQuotaExceeded 
                      ? 'bg-amber-50 border-amber-200 text-amber-800' 
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={isQuotaExceeded ? 'text-amber-500' : 'text-red-500'}>
                      <Settings2 size={20} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold">{isQuotaExceeded ? 'Limite de Uso Atingido' : 'Erro na Geração'}</p>
                      <p className="text-xs mt-1 leading-relaxed">{errorMsg}</p>
                    </div>
                    <button 
                      onClick={() => setErrorMsg(null)}
                      className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {isQuotaExceeded && (
                    <div className="mt-2 text-[10px] opacity-70 italic">
                      Dica: Para evitar este erro, tente textos mais curtos ou aguarde mais tempo entre as gerações.
                    </div>
                  )}
                </motion.div>
              )}

              <AnimatePresence>
                {textActionNotice && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className={`mb-3 px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
                      textActionNotice.type === 'error'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : textActionNotice.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    }`}
                  >
                    <span>{textActionNotice.message}</span>
                    <button
                      type="button"
                      onClick={() => setTextActionNotice(null)}
                      className="opacity-60 hover:opacity-100 shrink-0"
                    >
                      <X size={14} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className="relative"
              >
                <textarea
                  ref={textareaRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Digite, cole ou arraste um arquivo .txt, .doc ou .docx aqui..."
                  className={`w-full h-36 md:h-64 lg:h-72 min-h-[120px] max-h-[700px] p-3.5 pb-6 md:p-4 md:pb-6 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors resize-none text-base md:text-lg leading-relaxed outline-none ${
                    isDraggingFile
                      ? 'border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-300'
                      : 'border-gray-200'
                  }`}
                />
                <button
                  type="button"
                  onPointerDown={handleTextareaResizeStart}
                  aria-label="Arrastar para ajustar a altura da caixa de texto"
                  title="Arraste para ajustar a altura"
                  className="absolute bottom-1.5 right-1.5 w-7 h-7 flex items-end justify-end p-1.5 text-gray-400 hover:text-indigo-600 active:text-indigo-600 touch-none cursor-ns-resize select-none rounded-br-lg"
                >
                  <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
                    <path
                      d="M14 6L6 14M14 10.5L10.5 14"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                {isDraggingFile && (
                  <div className="absolute inset-0 bg-indigo-600/10 border-2 border-dashed border-indigo-500 rounded-xl flex flex-col items-center justify-center pointer-events-none backdrop-blur-[1px]">
                    <Upload size={28} className="text-indigo-600 mb-1.5" />
                    <span className="text-sm font-bold text-indigo-700">Solte o arquivo .txt, .doc ou .docx aqui</span>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap justify-between items-center gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs text-gray-400 font-medium">
                    {text.length} caracteres
                  </span>
                  {uploadedFileName && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-lg border border-indigo-200/80">
                      <FileText size={12} />
                      <span className="max-w-[160px] truncate">{uploadedFileName}</span>
                      <button
                        type="button"
                        onClick={() => setUploadedFileName(null)}
                        className="text-indigo-400 hover:text-indigo-700"
                        title="Remover indicador do arquivo"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                  {isGuestMode && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${
                        guestRemainingGenerations > 0
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      <Lock size={11} className="shrink-0" />
                      <span>
                        {guestRemainingGenerations > 0
                          ? `Visitante: ${guestRemainingGenerations} de ${guestUsage.limit} gerações`
                          : 'Limite de 2 gerações atingido'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openAuthPopup('register')}
                        className="underline font-bold hover:text-indigo-700 cursor-pointer"
                      >
                        Liberar
                      </button>
                    </span>
                  )}
                </div>
                <button
                  onClick={generateAudio}
                  disabled={isGenerating || !text.trim()}
                  className={`hidden md:flex items-center gap-2 px-8 py-3 rounded-xl font-bold transition-all shadow-lg cursor-pointer ${
                    isGenerating || !text.trim()
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                      : isGuestMode && guestRemainingGenerations === 0
                      ? 'bg-amber-600 text-white hover:bg-amber-700 active:scale-95'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-200 active:scale-95'
                  }`}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="animate-spin" size={20} />
                      {status || 'Gerando...'}
                    </>
                  ) : isGuestMode && guestRemainingGenerations === 0 ? (
                    <>
                      <Lock size={18} />
                      Cadastre-se para Gerar
                    </>
                  ) : (
                    <>
                      <Volume2 size={20} />
                      Gerar Áudio
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* Player Section */}
          <AnimatePresence>
            {currentAudio && (
              <motion.section
                ref={playerSectionRef}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-indigo-950 text-white rounded-2xl p-4 sm:p-5 shadow-2xl shadow-indigo-950/40 border border-indigo-800/50"
              >
                {/* Real-time Audio Waves Visualizer around the Player Button */}
                <AudioVisualizer
                  audioRef={audioRef}
                  isPlaying={isPlaying}
                  onTogglePlay={togglePlay}
                  onDownload={downloadAudio}
                  onShare={handleShare}
                  copiedShare={copiedShare}
                  audioUrl={currentAudio.url}
                  voiceName={currentAudio.voiceName}
                  nuanceLabel={currentAudio.nuanceLabel}
                  toneLabel={currentAudio.toneLabel}
                />

                <audio
                  key={currentAudio.id}
                  ref={audioRef}
                  preload="auto"
                  onEnded={() => setIsPlaying(false)}
                  onCanPlayThrough={() => console.log('Áudio pronto para reprodução')}
                  onError={(e) => {
                    const audio = e.target as HTMLAudioElement;
                    const error = audio.error;
                    console.error('Audio error details:', {
                      message: error?.message,
                      code: error?.code,
                      src: audio.currentSrc || audio.src,
                      readyState: audio.readyState
                    });
                    setIsPlaying(false);
                  }}
                  className="hidden"
                >
                  <source src={currentAudio.url} type={currentAudio.type} />
                </audio>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {/* Sidebar Controls */}
        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <section className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
            <div className="space-y-4">
              <LanguageSelector
                selectedLanguage={selectedLanguage}
                onSelectLanguage={setSelectedLanguage}
              />

              <div>
                <div className="flex items-center justify-between gap-1.5 mb-2.5">
                  <label className="text-sm font-bold text-gray-800 whitespace-nowrap">Vozes</label>
                  <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-xl border border-gray-200/60 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setGenderFilter('Feminino');
                        if (selectedVoice.gender !== 'Feminino') {
                          setSelectedVoice(
                            VOICES.find((v) => v.id === GUEST_FEMALE_VOICE_ID) ||
                              VOICES.find((v) => v.gender === 'Feminino') ||
                              VOICES[0]
                          );
                        }
                      }}
                      className={`flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        genderFilter === 'Feminino'
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-white/80'
                      }`}
                    >
                      <VoiceGenderSticker gender="Feminino" isSelected={genderFilter === 'Feminino'} size="sm" />
                      <span>Femininas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGenderFilter('Masculino');
                        if (selectedVoice.gender !== 'Masculino') {
                          setSelectedVoice(
                            VOICES.find((v) => v.id === GUEST_MALE_VOICE_ID) ||
                              VOICES.find((v) => v.gender === 'Masculino') ||
                              VOICES[0]
                          );
                        }
                      }}
                      className={`flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        genderFilter === 'Masculino'
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-white/80'
                      }`}
                    >
                      <VoiceGenderSticker gender="Masculino" isSelected={genderFilter === 'Masculino'} size="sm" />
                      <span>Masculinas</span>
                    </button>
                  </div>
                </div>
                <select
                  value={selectedVoice.id}
                  onChange={(e) => {
                    const nextVoice = VOICES.find((v) => v.id === e.target.value) || VOICES[0];
                    if (isGuestMode && !isVoiceAllowedForGuest(nextVoice)) {
                      openAuthPopup(
                        'register',
                        'No modo visitante apenas 1 voz feminina (Ana) e 1 voz masculina (Ricardo) estão disponíveis. Cadastre-se para liberar todas as 27 vozes!'
                      );
                      return;
                    }
                    setSelectedVoice(nextVoice);
                  }}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-medium text-sm"
                >
                  {genderFilter === 'Feminino' && (
                    <optgroup label="👩 Vozes Femininas">
                      {VOICES.filter((v) => v.gender === 'Feminino').map((voice) => {
                        const locked = isGuestMode && !isVoiceAllowedForGuest(voice);
                        return (
                          <option key={voice.id} value={voice.id} disabled={locked}>
                            {locked
                              ? `🔒 ${voice.name} (${voice.description}) — Cadastro necessário`
                              : `${voice.name} (${voice.description})`}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {genderFilter === 'Masculino' && (
                    <optgroup label="👨 Vozes Masculinas">
                      {VOICES.filter((v) => v.gender === 'Masculino').map((voice) => {
                        const locked = isGuestMode && !isVoiceAllowedForGuest(voice);
                        return (
                          <option key={voice.id} value={voice.id} disabled={locked}>
                            {locked
                              ? `🔒 ${voice.name} (${voice.description}) — Cadastro necessário`
                              : `${voice.name} (${voice.description})`}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </select>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs text-gray-400 italic">{selectedVoice.description}</p>
                  {isGuestMode && (
                    <button
                      type="button"
                      onClick={() =>
                        openAuthPopup(
                          'register',
                          'Cadastre-se gratuitamente para desbloquear todas as vozes femininas e masculinas.'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock size={11} />
                      <span>Liberar +25 vozes</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="tone-slider"
                    className="text-sm font-bold text-gray-800 whitespace-nowrap shrink-0"
                  >
                    Tonalidade
                  </label>
                  <div className="flex-1 min-w-0 flex items-center bg-gray-100 px-2.5 py-2 rounded-xl border border-gray-200/70">
                    <input
                      id="tone-slider"
                      type="range"
                      min={1}
                      max={3}
                      step={1}
                      value={selectedTone.level}
                      onChange={(e) => {
                        const level = Number(e.target.value);
                        const found = TONE_OPTIONS.find(t => t.level === level);
                        if (found) setSelectedTone(found);
                      }}
                      aria-label="Tonalidade"
                      className="w-full h-1.5 bg-indigo-200 rounded-full appearance-none cursor-pointer accent-indigo-600 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-indigo-600 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-indigo-600 [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-pointer"
                    />
                  </div>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs text-gray-400 italic leading-snug">
                    {selectedTone.description}
                  </p>
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100 shrink-0 whitespace-nowrap">
                    {selectedTone.label}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="block text-sm font-bold text-gray-800 whitespace-nowrap">Nuance / Emoção</label>
                  {isGuestMode && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 whitespace-nowrap">
                      <Lock size={10} />
                      <span>1 liberada (Visitante)</span>
                    </span>
                  )}
                </div>
                <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1.5 snap-x snap-mandatory custom-scrollbar">
                  {NUANCES.map((nuance) => {
                    const isSelected = selectedNuance.id === nuance.id;
                    const locked = isGuestMode && !isNuanceAllowedForGuest(nuance);
                    return (
                      <button
                        key={nuance.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            openAuthPopup(
                              'register',
                              'No modo visitante apenas a nuance Neutro está disponível. Cadastre-se para liberar todas as nuances de voz!'
                            );
                            return;
                          }
                          setSelectedNuance(nuance);
                        }}
                        title={locked ? `${nuance.label} — Requer cadastro` : nuance.label}
                        className={`relative shrink-0 snap-start min-w-[70px] flex flex-col items-center justify-center gap-1 px-2.5 py-2 text-center rounded-xl border transition-all cursor-pointer ${
                          locked
                            ? 'bg-gray-50 border-gray-200/70 text-gray-400 opacity-75 hover:opacity-100 hover:border-indigo-200'
                            : isSelected
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-800 shadow-sm'
                            : 'bg-white border-gray-200/80 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {locked && (
                          <span className="absolute top-1 right-1 text-amber-600" aria-hidden="true">
                            <Lock size={10} />
                          </span>
                        )}
                        <NuanceSticker id={nuance.id} isSelected={isSelected && !locked} size="sm" />
                        <span className="text-[10px] font-bold leading-tight whitespace-nowrap">
                          {nuance.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* History */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-gray-700 font-semibold min-w-0">
                <History size={18} className="text-indigo-500 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight whitespace-nowrap truncate">Histórico</h2>
              </div>
              {!isGuestMode && (
                <button
                  type="button"
                  onClick={clearHistory}
                  disabled={history.length === 0}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Limpar Histórico"
                >
                  <Trash2 size={12} />
                  <span>Limpar Histórico</span>
                </button>
              )}
            </div>

            {isGuestMode ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-center space-y-3">
                <div className="mx-auto w-9 h-9 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Lock size={16} />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800">
                    Histórico indisponível sem cadastro
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Faça login ou cadastre-se para salvar e reproduzir seu histórico de locuções.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthPopup('login')}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    Entrar
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthPopup('register')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Cadastrar
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                {history.length === 0 ? (
                  <p className="text-center py-8 text-gray-400 text-sm italic">Nenhum áudio gerado ainda.</p>
                ) : (
                  history.map((item) => (
                    <div 
                      key={item.id}
                      onClick={() => {
                        setCurrentAudio(item);
                        setIsPlaying(false);
                      }}
                      className={`p-3 rounded-xl border cursor-pointer transition-all hover:shadow-md ${
                        currentAudio?.id === item.id ? 'bg-indigo-50 border-indigo-100' : 'bg-gray-50 border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-indigo-600">{item.voiceName}</span>
                          <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-medium">{item.nuanceLabel}</span>
                          {item.toneLabel && (
                            <span className="text-[10px] bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded font-medium">{item.toneLabel}</span>
                          )}
                        </div>
                        <span className="text-[10px] text-gray-400">{new Date(item.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-xs text-gray-600 line-clamp-2 leading-tight">{item.text}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 bg-slate-950 text-slate-300 border-t border-slate-800/80 pt-6 pb-24 md:py-6 px-6">
        <div className="max-w-5xl mx-auto flex items-center justify-center text-xs sm:text-sm">
          <p className="font-medium text-slate-200 text-center">
            LocStudio AI 2026 - 2027 - Bem Vindo ao Futuro da Locução!
          </p>
        </div>
      </footer>

      {/* Mobile-only Left-to-Right Slide-In Drawer Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-[120] flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              aria-label="Menu do aplicativo"
              className="relative z-10 w-72 max-w-[82vw] h-full bg-white text-slate-900 shadow-2xl border-r border-slate-200 flex flex-col justify-between p-5"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="bg-indigo-600 p-1.5 rounded-xl shadow-md shadow-indigo-500/20">
                      <Mic2 className="text-white w-4 h-4" />
                    </div>
                    <span className="text-base font-bold tracking-tight text-slate-900">
                      LocStudio AI
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Fechar menu"
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Conta do usuário
                  </span>
                  {currentUser ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        {currentUser.isAdmin ? (
                          <Crown size={16} className="text-amber-500 shrink-0" />
                        ) : (
                          <UserCheck size={16} className="text-emerald-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              @{currentUser.username}
                            </p>
                            {currentUser.isAdmin && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                Admin
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                        </div>
                      </div>
                      {currentUser.isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMobileMenuOpen(false);
                            setAdminPanelOpen(true);
                          }}
                          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          <ShieldCheck size={14} />
                          <span>Painel Admin (Acesso Total)</span>
                        </button>
                      )}
                      {spreadsheetMeta.spreadsheetUrl ? (
                        <a
                          href={spreadsheetMeta.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                        >
                          <FileSpreadsheet size={13} />
                          <span>Abrir Planilha Google Sheets</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={handleRequestGoogleSync}
                          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold cursor-pointer"
                        >
                          <FileSpreadsheet size={13} />
                          <span>Sincronizar Google Sheets</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                      >
                        <LogOut size={13} />
                        <span>Sair da Conta</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Modo visitante ({guestRemainingGenerations} de {guestUsage.limit} gerações restantes).
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openAuthPopup('login')}
                          className="py-2 px-3 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                        >
                          Entrar
                        </button>
                        <button
                          type="button"
                          onClick={() => openAuthPopup('register')}
                          className="py-2 px-3 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Cadastrar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Versão do aplicativo
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-base font-bold text-slate-900">
                      {currentUser?.isAdmin ? 'Versão Administrador' : 'Versão Básica'}
                    </p>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                        currentUser?.isAdmin
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {currentUser?.isAdmin ? 'Acesso Total' : 'Ativa'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    {currentUser?.isAdmin
                      ? 'Acesso total liberado para vozes, nuances, histórico, gerações ilimitadas e gestão.'
                      : 'Você está utilizando a edição gratuita com os recursos essenciais de locução.'}
                  </p>
                </div>

                <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white p-4 shadow-lg shadow-indigo-600/20 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-100">
                      <Sparkles size={14} />
                      <span>LocStudio AI Premium</span>
                    </div>
                    <p className="text-xs text-indigo-100/90 leading-relaxed">
                      Desbloqueie recursos avançados e experiência completa no aplicativo oficial.
                    </p>
                  </div>

                  <a
                    href="https://play.google.com/store"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-white text-slate-900 hover:bg-indigo-50 font-bold text-xs shadow-md transition-all active:scale-95"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                      <path fill="#00D2FF" d="M3.6 2.3c-.4.4-.6 1-.6 1.8v15.8c0 .8.2 1.4.6 1.8l.1.1 8.8-8.8v-.2L3.7 2.2l-.1.1z" />
                      <path fill="#00F076" d="M15.4 14.9l-2.9-2.9v-.2l2.9-2.9.1.1 3.5 2c1 .6 1 1.5 0 2l-3.5 2-.1-.1z" />
                      <path fill="#FF3A44" d="M15.5 14.8L12.5 12 3.6 20.9c.3.3.9.4 1.6 0l10.3-6.1z" />
                      <path fill="#FFC900" d="M15.5 9.2L5.2 3.1c-.7-.4-1.3-.3-1.6 0L12.5 12l3-2.8z" />
                    </svg>
                    <span>Adquirir Premium na PlayStore</span>
                  </a>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 text-center">
                <p className="text-[11px] font-medium text-slate-400">
                  LocStudio AI 2026 - 2027
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile-only Fixed Floating Generate Audio Button */}
      <div className="md:hidden fixed inset-x-0 bottom-4 z-[100] px-4 pointer-events-none">
        <div className="max-w-md mx-auto">
          <button
            type="button"
            onClick={generateAudio}
            disabled={isGenerating || !text.trim()}
            className={`pointer-events-auto w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold text-base transition-all cursor-pointer ${
              isGenerating || !text.trim()
                ? 'bg-slate-200/95 backdrop-blur-md text-slate-500 border border-slate-300 shadow-lg shadow-slate-900/15 cursor-not-allowed'
                : isGuestMode && guestRemainingGenerations === 0
                ? 'bg-amber-600 text-white hover:bg-amber-700 shadow-xl ring-2 ring-white/80 active:scale-95'
                : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xl shadow-indigo-950/35 ring-2 ring-white/80 active:scale-95'
            }`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                {status || 'Gerando...'}
              </>
            ) : isGuestMode && guestRemainingGenerations === 0 ? (
              <>
                <Lock size={18} />
                Cadastre-se para Gerar
              </>
            ) : (
              <>
                <Volume2 size={20} />
                <span>
                  {isGuestMode
                    ? `Gerar Áudio (${guestRemainingGenerations}/${guestUsage.limit})`
                    : 'Gerar Áudio'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Login & Registration Popup Modal */}
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        contextMessage={authContextMessage}
        spreadsheetId={spreadsheetMeta.spreadsheetId}
        spreadsheetUrl={spreadsheetMeta.spreadsheetUrl}
        preloadedCaptcha={preloadedCaptcha}
        onConsumePreloadedCaptcha={() => setPreloadedCaptcha(null)}
        onSpreadsheetCreated={(info) =>
          setSpreadsheetMeta({
            spreadsheetId: info.spreadsheetId,
            spreadsheetUrl: info.spreadsheetUrl,
          })
        }
        onClose={() => {
          setAuthModalOpen(false);
          setAuthContextMessage(null);
        }}
        onSuccess={handleAuthSuccess}
      />

      {/* Explicit Confirmation Modal for Manual Google Sheets Sync */}
      <AnimatePresence>
        {pendingSyncConfirmToken && (
          <div
            className="fixed inset-0 z-[160] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sync-confirm-title"
          >
            <div
              onClick={() => !isSyncingSheets && setPendingSyncConfirmToken(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700 shrink-0">
                  <FileSpreadsheet size={20} />
                </div>
                <div className="space-y-1">
                  <h3 id="sync-confirm-title" className="text-sm font-bold text-slate-900">
                    Confirmar sincronização no Google Sheets
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Deseja criar ou atualizar a planilha "LocStudio AI - Usuários e Logins" com seus dados de cadastro e registro de login?
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingSyncConfirmToken(null)}
                  disabled={isSyncingSheets}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGoogleSync}
                  disabled={isSyncingSheets}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSyncingSheets ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Sincronizando...</span>
                    </>
                  ) : (
                    <span>Confirmar</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Administrator Panel Modal */}
      {currentUser?.isAdmin && (
        <AdminPanelModal
          isOpen={adminPanelOpen}
          currentUser={currentUser}
          onClose={() => setAdminPanelOpen(false)}
          onUserUpdated={(updated) => setCurrentUser(updated)}
          onSpreadsheetUpdated={(info) =>
            setSpreadsheetMeta({
              spreadsheetId: info.spreadsheetId,
              spreadsheetUrl: info.spreadsheetUrl,
            })
          }
        />
      )}

      <style>{`
        .custom-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: #E5E7EB transparent;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
          height: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-button {
          display: none;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #E5E7EB;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #D1D5DB;
        }
      `}</style>
    </div>
  );
}
