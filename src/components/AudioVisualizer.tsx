import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Download, Share2, Check, Play, Pause, Activity } from 'lucide-react';

interface AudioVisualizerProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onDownload: () => void;
  onShare: () => void;
  copiedShare: boolean;
  audioUrl?: string;
  voiceName?: string;
  nuanceLabel?: string;
  toneLabel?: string;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  audioRef,
  isPlaying,
  onTogglePlay,
  onDownload,
  onShare,
  copiedShare,
  audioUrl,
  voiceName,
  nuanceLabel,
  toneLabel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const connectedElementRef = useRef<HTMLAudioElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const phaseRef = useRef<number>(0);

  // Setup Web Audio API analyser safely
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    const setupAudioContext = async () => {
      try {
        if (!audioContextRef.current) {
          const AudioContextClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (AudioContextClass) {
            audioContextRef.current = new AudioContextClass();
          }
        }

        const ctx = audioContextRef.current;
        if (!ctx) return;

        if (ctx.state === 'suspended' && isPlaying) {
          await ctx.resume();
        }

        if (!analyserRef.current) {
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.8;
          analyserRef.current = analyser;
        }

        // Only connect once per element
        if (connectedElementRef.current !== audioEl) {
          try {
            if (sourceNodeRef.current) {
              sourceNodeRef.current.disconnect();
            }
            const source = ctx.createMediaElementSource(audioEl);
            source.connect(analyserRef.current);
            analyserRef.current.connect(ctx.destination);
            sourceNodeRef.current = source;
            connectedElementRef.current = audioEl;
          } catch (err) {
            console.warn('Web Audio node connection note:', err);
          }
        }
      } catch (e) {
        console.warn('AudioContext fallback:', e);
      }
    };

    if (isPlaying) {
      setupAudioContext();
    }
  }, [audioRef, isPlaying, audioUrl]);

  // Track playback time and duration
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration || 0);
    const handleDurationChange = () => setDuration(audio.duration || 0);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('durationchange', handleDurationChange);

    if (audio.duration) {
      setDuration(audio.duration);
    }

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('durationchange', handleDurationChange);
    };
  }, [audioRef, audioUrl]);

  // Circular Canvas Render Loop (Waves surrounding the button)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let localPhase = phaseRef.current;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
      }

      const width = rect.width;
      const height = rect.height;
      const centerX = width / 2;
      const centerY = height / 2;

      ctx.clearRect(0, 0, width, height);

      // Read audio data from Web Audio Analyser if available
      let frequencyData: Uint8Array | null = null;
      let timeData: Uint8Array | null = null;
      let averageEnergy = 0;

      if (analyserRef.current) {
        const bufferLength = analyserRef.current.frequencyBinCount;
        const freqArray = new Uint8Array(bufferLength);
        const timeArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(freqArray);
        analyserRef.current.getByteTimeDomainData(timeArray);

        frequencyData = freqArray;
        timeData = timeArray;

        let sum = 0;
        for (let i = 0; i < freqArray.length; i++) {
          sum += freqArray[i];
        }
        averageEnergy = sum / (freqArray.length * 255);
      }

      // Voice harmonic simulation when audio is active
      if (isPlaying && averageEnergy < 0.05) {
        const t = performance.now() / 1000;
        averageEnergy = 0.35 + 0.25 * Math.sin(t * 3.5) * Math.cos(t * 6.2);
      } else if (!isPlaying) {
        averageEnergy = 0.03;
      }

      if (isPlaying) {
        localPhase += 0.05 + averageEnergy * 0.08;
      } else {
        localPhase += 0.008;
      }
      phaseRef.current = localPhase;

      const baseRadius = Math.min(centerX, centerY) * 0.43; // Radius just outside the central play button
      const maxRadius = Math.min(centerX, centerY) * 0.94;

      // 1. Draw glowing ambient radial background gradient behind the ring
      if (isPlaying) {
        const bgGlow = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.8, centerX, centerY, maxRadius);
        bgGlow.addColorStop(0, 'rgba(99, 102, 241, 0.22)');
        bgGlow.addColorStop(0.5, 'rgba(168, 85, 247, 0.12)');
        bgGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bgGlow;
        ctx.beginPath();
        ctx.arc(centerX, centerY, maxRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Draw Radial Equalizer / Frequency Wave Bars around the circle
      const numBars = 48;
      for (let i = 0; i < numBars; i++) {
        const angle = (i / numBars) * Math.PI * 2 + localPhase * 0.15;
        let barFactor = 0;

        if (isPlaying && frequencyData && frequencyData.length > 0) {
          const dataIdx = Math.floor((i / numBars) * (frequencyData.length * 0.7));
          barFactor = frequencyData[dataIdx] / 255;
        }

        // Harmonic speech oscillation fallback
        if (isPlaying && barFactor < 0.05) {
          const norm = i / numBars;
          const w1 = Math.sin(norm * Math.PI * 4 + localPhase * 2.2);
          const w2 = Math.cos(norm * Math.PI * 6 - localPhase * 1.8);
          barFactor = (0.25 + 0.65 * Math.abs(w1 * 0.5 + w2 * 0.5)) * (averageEnergy * 2);
        } else if (!isPlaying) {
          barFactor = 0.08 * (0.5 + 0.5 * Math.sin((i / numBars) * Math.PI * 2 + localPhase));
        }

        barFactor = Math.min(1, Math.max(0.04, barFactor));
        const barLength = barFactor * (maxRadius - baseRadius);
        const rStart = baseRadius + 4;
        const rEnd = rStart + barLength;

        const x1 = centerX + Math.cos(angle) * rStart;
        const y1 = centerY + Math.sin(angle) * rStart;
        const x2 = centerX + Math.cos(angle) * rEnd;
        const y2 = centerY + Math.sin(angle) * rEnd;

        // Gradient for each radial bar
        const barGrad = ctx.createLinearGradient(x1, y1, x2, y2);
        if (isPlaying) {
          barGrad.addColorStop(0, 'rgba(129, 140, 248, 0.85)'); // Indigo 400
          barGrad.addColorStop(0.6, 'rgba(192, 132, 252, 0.95)'); // Purple 400
          barGrad.addColorStop(1, 'rgba(56, 189, 248, 1)'); // Sky 400
        } else {
          barGrad.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
          barGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
        }

        ctx.strokeStyle = barGrad;
        ctx.lineWidth = isPlaying ? 2.2 : 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Glowing dot cap on peaks
        if (isPlaying && barFactor > 0.4) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.arc(x2, y2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Draw Concentric Fluid Oscillating Wave Rings around the button
      const waveRings = [
        {
          baseR: baseRadius + (isPlaying ? 6 : 3),
          color: 'rgba(99, 102, 241, 0.8)', // Indigo
          glow: 'rgba(99, 102, 241, 0.6)',
          amplitude: (isPlaying ? 6 + averageEnergy * 10 : 1.5),
          harmonics: 4,
          speed: 1.2,
          lineWidth: 2,
        },
        {
          baseR: baseRadius + (isPlaying ? 12 : 7),
          color: 'rgba(236, 72, 153, 0.75)', // Pink/Magenta
          glow: 'rgba(236, 72, 153, 0.5)',
          amplitude: (isPlaying ? 5 + averageEnergy * 9 : 1.2),
          harmonics: 6,
          speed: -1.4,
          lineWidth: 1.5,
        },
        {
          baseR: baseRadius + (isPlaying ? 18 : 11),
          color: 'rgba(56, 189, 248, 0.85)', // Cyan
          glow: 'rgba(56, 189, 248, 0.6)',
          amplitude: (isPlaying ? 4 + averageEnergy * 8 : 1),
          harmonics: 5,
          speed: 1.8,
          lineWidth: 1.5,
        },
      ];

      waveRings.forEach((ring) => {
        ctx.beginPath();
        const steps = 90;
        for (let s = 0; s <= steps; s++) {
          const theta = (s / steps) * Math.PI * 2;
          let waveOffset = 0;

          if (isPlaying && timeData && timeData.length > 0) {
            const dataIdx = Math.floor((s / steps) * (timeData.length - 1));
            waveOffset = ((timeData[dataIdx] - 128) / 128) * ring.amplitude * 1.5;
          }

          const harmonic = Math.sin(theta * ring.harmonics + localPhase * ring.speed) *
            Math.cos(theta * 2 - localPhase * 0.6);

          const r = ring.baseR + (waveOffset !== 0 ? waveOffset : harmonic * ring.amplitude);
          const px = centerX + Math.cos(theta) * r;
          const py = centerY + Math.sin(theta) * r;

          if (s === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.lineWidth;

        if (isPlaying) {
          ctx.save();
          ctx.shadowColor = ring.glow;
          ctx.shadowBlur = 10;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.stroke();
        }
      });

      // 4. Subtle inner base boundary ring around the button
      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
      ctx.strokeStyle = isPlaying ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying]);

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newProgress = Math.max(0, Math.min(1, clickX / rect.width));
    audio.currentTime = newProgress * duration;
    setCurrentTime(audio.currentTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (audioRef.current) {
      audioRef.current.volume = newVol;
      audioRef.current.muted = newVol === 0;
    }
    setIsMuted(newVol === 0);
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isMuted) {
      audio.muted = false;
      audio.volume = volume || 1;
      setIsMuted(false);
    } else {
      audio.muted = true;
      setIsMuted(true);
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="w-full">
      <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6">
        {/* Circular Audio Wave Visualizer around the Play Button */}
        <div className="relative flex items-center justify-center shrink-0 w-36 h-36 sm:w-40 sm:h-40">
          {/* Real-time Circular Wave Canvas */}
          <canvas
            ref={canvasRef}
            className="w-full h-full block absolute inset-0 pointer-events-none"
          />

          {/* Glowing Aura behind button when playing */}
          <div
            className={`absolute w-16 h-16 rounded-full blur-xl transition-all duration-300 ${
              isPlaying
                ? 'bg-gradient-to-tr from-indigo-500 via-purple-500 to-sky-400 opacity-70 animate-pulse scale-110'
                : 'opacity-0 scale-95'
            }`}
          />

          {/* Central Play/Pause Button */}
          <div className="relative z-10 bg-indigo-900/40 p-1.5 rounded-full backdrop-blur-sm border border-white/10 shadow-inner">
            <button
              onClick={onTogglePlay}
              className="w-12 h-12 bg-white text-indigo-950 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-2xl hover:shadow-indigo-400/40 group cursor-pointer"
              title={isPlaying ? 'Pausar Áudio' : 'Reproduzir Áudio'}
            >
              {isPlaying ? (
                <Pause size={22} fill="currentColor" className="text-indigo-950" />
              ) : (
                <Play size={22} fill="currentColor" className="text-indigo-950 ml-0.5 group-hover:scale-110 transition-transform" />
              )}
            </button>
          </div>
        </div>

        {/* Info, Progress Scrubber & Action Controls */}
        <div className="flex-1 w-full text-center md:text-left space-y-2">
          <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">Áudio Gerado com Sucesso</h3>
            {isPlaying && (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                REPRODUZINDO EM TEMPO REAL
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-indigo-200 text-xs sm:text-sm">
            <span>Voz: <strong className="text-white font-semibold">{voiceName || 'Padrão'}</strong></span>
            {nuanceLabel && <span>• Nuance: <strong className="text-white font-semibold">{nuanceLabel}</strong></span>}
            {toneLabel && <span>• Tom: <strong className="text-white font-semibold">{toneLabel}</strong></span>}
          </div>

          {/* Progress Scrubber */}
          <div className="space-y-1 pt-0.5">
            <div
              onClick={handleSeek}
              className="relative w-full h-2 bg-white/10 hover:bg-white/20 rounded-full cursor-pointer transition-all overflow-hidden"
              title="Clique para avançar ou retroceder"
            >
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-400 rounded-full transition-all relative"
                style={{ width: `${progressPercent}%` }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rounded-full shadow-md"></div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-indigo-200/80 font-mono">
              <span>{formatTime(currentTime)}</span>
              <div className="flex items-center gap-3">
                {/* Volume slider */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="text-indigo-300 hover:text-white transition-colors"
                    title={isMuted ? 'Desmutar' : 'Mutar'}
                  >
                    {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-14 sm:w-18 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-indigo-400"
                  />
                </div>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons: Download + Share */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
            <button
              onClick={onDownload}
              className="flex items-center gap-2 px-3.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl transition-all text-xs sm:text-sm font-semibold border border-white/15 shadow-sm active:scale-95 text-white hover:border-white/30 cursor-pointer"
              title="Baixar arquivo de áudio MP3"
            >
              <Download size={15} />
              <span>Download MP3</span>
            </button>

            <button
              onClick={onShare}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl transition-all text-xs sm:text-sm font-semibold border shadow-sm active:scale-95 cursor-pointer ${
                copiedShare
                  ? 'bg-emerald-600/30 text-emerald-200 border-emerald-500/50'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15 hover:border-white/30'
              }`}
              title="Compartilhar áudio ou copiar link"
            >
              {copiedShare ? (
                <>
                  <Check size={15} className="text-emerald-300" />
                  <span>Link Copiado!</span>
                </>
              ) : (
                <>
                  <Share2 size={15} />
                  <span>Compartilhar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
