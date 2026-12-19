import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const VIDEO_ID = 1256712300;
const STORAGE_KEY = `poa-sales-video-${VIDEO_ID}-position`;
/** Só oferece retomar a partir daqui: antes disso não houve consumo real. */
const MIN_RESUME_SECONDS = 20;
/** Usado apenas enquanto o player ainda não informou a duração real. */
const FALLBACK_LENGTH_SECONDS = 900;
/** Margem do fim em que retomar deixa de fazer sentido. */
const END_MARGIN_SECONDS = 15;

type VideoPhase = "loading" | "preview" | "blocked" | "resume" | "active" | "error";

type VimeoPlayer = {
  ready(): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  setMuted(muted: boolean): Promise<boolean>;
  setPlaybackRate(rate: number): Promise<number>;
  getMuted(): Promise<boolean>;
  getPaused(): Promise<boolean>;
  setCurrentTime(seconds: number): Promise<number>;
  on(
    event: string,
    callback: (data: {
      seconds?: number;
      duration?: number;
      volume?: number;
      muted?: boolean;
    }) => void,
  ): void;
  destroy(): Promise<void>;
};

type VimeoConstructor = new (
  element: HTMLElement,
  options: Record<string, string | number | boolean>,
) => VimeoPlayer;

declare global {
  interface Window {
    Vimeo?: { Player: VimeoConstructor };
  }
}

let sdkPromise: Promise<VimeoConstructor> | undefined;

function loadVimeoSdk(): Promise<VimeoConstructor> {
  if (window.Vimeo?.Player) return Promise.resolve(window.Vimeo.Player);
  if (!sdkPromise) {
    sdkPromise = new Promise<VimeoConstructor>((resolve, reject) => {
      const script = document.createElement("script");
      const timeout = window.setTimeout(() => {
        script.remove();
        reject(new Error("Vimeo demorou para carregar"));
      }, 12000);
      script.src = "https://player.vimeo.com/api/player.js";
      script.async = true;
      script.onload = () => {
        window.clearTimeout(timeout);
        if (window.Vimeo?.Player) resolve(window.Vimeo.Player);
        else reject(new Error("Player indisponível"));
      };
      script.onerror = () => {
        window.clearTimeout(timeout);
        script.remove();
        reject(new Error("Não foi possível carregar o player"));
      };
      document.head.appendChild(script);
    }).catch((error: unknown) => {
      sdkPromise = undefined;
      throw error;
    });
  }
  return sdkPromise;
}

/**
 * Posição salva da última visita. A duração do vídeo não é conhecida antes do
 * player carregar, então aqui só se exige o mínimo; o limite do fim é aplicado
 * depois, quando a duração real chega.
 */
function savedPosition(): number | null {
  try {
    const seconds = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(seconds) && seconds >= MIN_RESUME_SECONDS ? seconds : null;
  } catch {
    return null;
  }
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

/**
 * Vídeo de vendas da Academy.
 *
 * Reproduz mudo assim que entra em tela (único autoplay que os navegadores
 * permitem) e convida ao clique para ouvir desde o início. Não expõe os
 * controles do Vimeo: play, som e velocidade são próprios. Ao rolar a página
 * além dele, o mesmo iframe passa a flutuar em miniatura — sem remontar, para
 * o áudio não reiniciar — e no celular vira uma barra de áudio sob o cabeçalho.
 */
export function SalesVideo() {
  const slotRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<VimeoPlayer | null>(null);
  const listeningRef = useRef(false);
  const lastSavedSecondRef = useRef(0);
  const durationRef = useRef(FALLBACK_LENGTH_SECONDS);
  const previewPausedOffscreen = useRef(false);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<VideoPhase>("loading");
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(true);
  const [ended, setEnded] = useState(false);
  const [controlBusy, setControlBusy] = useState(false);
  const [controlError, setControlError] = useState("");
  const [playbackRate, setPlaybackRate] = useState(1);
  const [speedBusy, setSpeedBusy] = useState(false);
  const [soundRetry, setSoundRetry] = useState(false);
  const [pastVideo, setPastVideo] = useState(false);
  const [miniDismissed, setMiniDismissed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(96);

  const mini =
    pastVideo && !miniDismissed && (phase === "active" || (!mobile && phase === "preview"));
  const compact = mini && mobile;

  // Avanço visual adiantado no início e arrastado no fim, como em uma VSL. O
  // valor acessível (aria-valuenow) continua sendo a fração real decorrida.
  const visualProgress = ended ? 1 : Math.min(0.985, Math.pow(progress, 0.55));

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener("change", update);

    const header = document.querySelector('[data-testid="header"]');
    const observer = new ResizeObserver(() => {
      if (header) setHeaderHeight(header.getBoundingClientRect().height);
    });
    if (header) {
      setHeaderHeight(header.getBoundingClientRect().height);
      observer.observe(header);
    }

    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  // A barra de áudio é fixa e cobriria o topo da página: a classe no body
  // reserva a altura dela, e a variável leva a posição para o CSS.
  useEffect(() => {
    document.body.classList.toggle("poa-audio-docked", compact);
    document.body.style.setProperty("--poa-audio-bar-top", `${headerHeight}px`);
    return () => {
      document.body.classList.remove("poa-audio-docked");
    };
  }, [compact, headerHeight]);

  // No celular, o preview mudo fora da tela só gasta banda: pausa e retoma.
  useEffect(() => {
    const player = playerRef.current;
    if (!player || phase !== "preview") return;
    if (mobile && pastVideo) {
      previewPausedOffscreen.current = true;
      void player.pause().catch(() => setControlError("Não foi possível pausar o vídeo."));
    } else if (previewPausedOffscreen.current) {
      previewPausedOffscreen.current = false;
      void player.play().catch(() => setPhase("blocked"));
    }
  }, [mobile, pastVideo, phase]);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setPastVideo(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
        if (entry.isIntersecting) setMiniDismissed(false);
      },
      { threshold: 0 },
    );
    observer.observe(slot);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    let disposed = false;
    let player: VimeoPlayer | null = null;
    let playbackTimeout: number | undefined;

    listeningRef.current = false;
    lastSavedSecondRef.current = 0;
    durationRef.current = FALLBACK_LENGTH_SECONDS;
    setPhase("loading");
    setPaused(true);
    setMuted(true);
    setPlaybackRate(1);
    setEnded(false);
    setControlError("");
    setProgress(0);

    void loadVimeoSdk()
      .then(async (Player) => {
        if (disposed || !mountRef.current) return;

        player = new Player(mountRef.current, {
          id: VIDEO_ID,
          autoplay: false,
          muted: true,
          playsinline: true,
          controls: false,
          vimeo_logo: false,
          responsive: true,
          dnt: true,
          title: false,
          byline: false,
          portrait: false,
        });
        playerRef.current = player;

        playbackTimeout = window.setTimeout(() => {
          if (!disposed) setPhase((current) => (current === "loading" ? "error" : current));
        }, 15000);

        player.on("play", () => {
          if (disposed) return;
          window.clearTimeout(playbackTimeout);
          setPaused(false);
          setEnded(false);
          setPhase((current) =>
            current === "loading" || current === "blocked" ? "preview" : current,
          );
        });

        player.on("pause", () => {
          if (!disposed) setPaused(true);
        });

        player.on("volumechange", ({ muted, volume }) => {
          if (!disposed) setMuted(muted === true || volume === 0);
        });

        player.on("timeupdate", ({ seconds, duration }) => {
          if (disposed || typeof seconds !== "number") return;
          if (typeof duration === "number" && duration > 0) durationRef.current = duration;

          const total = durationRef.current;
          setProgress(Math.max(0, Math.min(1, seconds / total)));

          if (!listeningRef.current) return;
          const wholeSecond = Math.floor(seconds);
          if (
            wholeSecond >= MIN_RESUME_SECONDS &&
            wholeSecond < total - END_MARGIN_SECONDS &&
            Math.abs(wholeSecond - lastSavedSecondRef.current) >= 5
          ) {
            lastSavedSecondRef.current = wholeSecond;
            try {
              window.localStorage.setItem(STORAGE_KEY, String(wholeSecond));
            } catch {
              /* armazenamento indisponível */
            }
          }
        });

        player.on("ended", () => {
          if (disposed) return;
          setPaused(true);
          setEnded(true);
          setProgress(1);
          listeningRef.current = false;
          try {
            window.localStorage.removeItem(STORAGE_KEY);
          } catch {
            /* armazenamento indisponível */
          }
        });

        player.on("error", () => {
          if (!disposed) setPhase("error");
        });

        try {
          await player.ready();
        } catch {
          if (!disposed) setPhase("error");
          return;
        }
        if (disposed) return;

        window.clearTimeout(playbackTimeout);
        try {
          // O autoplay só é tentado mudo; no preview nada é salvo.
          await player.setMuted(true);
          playbackTimeout = window.setTimeout(() => {
            if (!disposed) setPhase((current) => (current === "loading" ? "blocked" : current));
          }, 8000);
          await player.play();
        } catch {
          if (!disposed) setPhase("blocked");
        }
      })
      .catch(() => {
        if (!disposed) setPhase("error");
      });

    return () => {
      disposed = true;
      window.clearTimeout(playbackTimeout);
      listeningRef.current = false;
      playerRef.current = null;
      if (player) void player.destroy().catch(() => {});
    };
  }, [attempt]);

  async function requestPreview() {
    const player = playerRef.current;
    if (!player) {
      setAttempt((value) => value + 1);
      return;
    }
    setPhase("loading");
    try {
      await player.setMuted(true);
      await player.play();
    } catch {
      setPhase("blocked");
    }
  }

  async function startWithSound(seconds: number) {
    const player = playerRef.current;
    if (!player) return;
    try {
      // O unmute precisa sair no mesmo toque, antes de qualquer await.
      const unmute = player.setMuted(false);
      const seek = player.setCurrentTime(seconds);
      await Promise.all([unmute, seek]);
      if (await player.getPaused()) await player.play();

      // Começar do início é uma escolha explícita: descarta o ponto salvo.
      if (seconds === 0) {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* armazenamento indisponível */
        }
      }

      setProgress(seconds / durationRef.current);
      const stillMuted = await player.getMuted();
      setMuted(stillMuted);
      setSoundRetry(stillMuted);
      listeningRef.current = true;
      lastSavedSecondRef.current = Math.floor(seconds);
      setPhase("active");
    } catch {
      listeningRef.current = false;
      setSoundRetry(true);
      setPhase("active");
    }
  }

  async function enableSound() {
    const player = playerRef.current;
    if (!player) return;
    try {
      const unmute = player.setMuted(false);
      const play = paused ? player.play() : Promise.resolve();
      await Promise.all([unmute, play]);
      const stillMuted = await player.getMuted();
      setMuted(stillMuted);
      setSoundRetry(stillMuted);
      listeningRef.current = !stillMuted;
    } catch {
      setSoundRetry(true);
    }
  }

  async function activate() {
    const saved = savedPosition();
    // A duração real só chega com o player: um ponto perto do fim é descartado.
    const usable = saved !== null && saved < durationRef.current - END_MARGIN_SECONDS;

    if (usable) {
      // A escolha precisa do player em tamanho normal, não da miniatura.
      if (mini) slotRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
      setResumeAt(saved);
      setPhase("resume");
      try {
        await playerRef.current?.pause();
      } catch {
        /* a escolha continua disponível */
      }
    } else {
      void startWithSound(0);
    }
  }

  async function changeSpeed(rate: number) {
    const player = playerRef.current;
    if (!player || speedBusy || ![1, 1.5, 2].includes(rate)) return;
    setSpeedBusy(true);
    setControlError("");
    try {
      setPlaybackRate(await player.setPlaybackRate(rate));
    } catch {
      setControlError("Não foi possível alterar a velocidade. Tente novamente.");
    } finally {
      setSpeedBusy(false);
    }
  }

  async function control(action: "playback" | "sound") {
    const player = playerRef.current;
    if (!player || controlBusy) return;
    setControlBusy(true);
    setControlError("");
    try {
      if (action === "sound") {
        if (muted) {
          await enableSound();
        } else {
          await player.setMuted(true);
          setMuted(await player.getMuted());
        }
      } else if (ended) {
        await player.setCurrentTime(0);
        setProgress(0);
        await player.play();
        listeningRef.current = true;
        lastSavedSecondRef.current = 0;
      } else if (paused) {
        await player.play();
      } else {
        await player.pause();
      }
    } catch {
      setControlError("Não foi possível alterar a reprodução. Tente novamente.");
    } finally {
      setControlBusy(false);
    }
  }

  async function dismissMini() {
    try {
      await playerRef.current?.pause();
      setMiniDismissed(true);
    } catch {
      setControlError("Não foi possível pausar. Tente novamente.");
    }
  }

  const backToVideo = () =>
    slotRef.current?.scrollIntoView({ block: "center", behavior: "instant" });

  const speedControl = (
    <select
      aria-label="Velocidade de reprodução"
      value={playbackRate}
      disabled={speedBusy}
      onChange={(event) => void changeSpeed(Number(event.target.value))}
      className="h-10 shrink-0 rounded-full border border-white/25 bg-[#0A2E76] px-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
      data-testid="select-video-speed"
    >
      <option value={1}>1x</option>
      <option value={1.5}>1,5x</option>
      <option value={2}>2x</option>
    </select>
  );

  return (
    <div
      ref={slotRef}
      data-testid="sales-video"
      aria-label="Vídeo de apresentação da Psicometria Online Academy"
      className="relative w-full rounded-xl bg-[#0A2E76]"
      style={{ aspectRatio: "16 / 9" }}
    >
      <div
        data-testid="sales-video-surface"
        data-mini={mini}
        data-compact={compact}
        className={`poa-video-surface overflow-hidden rounded-xl border border-[#0065FF]/30 bg-[#0A2E76] shadow-[0_18px_55px_rgba(10,46,118,0.22)] ${
          mini && !compact ? "poa-video-mini" : "absolute inset-0"
        }`}
      >
        <div
          ref={mountRef}
          className="absolute inset-0 [&>div]:!h-full [&>div]:!w-full [&_iframe]:!h-full [&_iframe]:!w-full"
        />

        {compact &&
          createPortal(
            <div
              data-testid="sales-video-audio-bar"
              style={{ top: headerHeight }}
              className="fixed inset-x-0 z-[45] flex h-12 items-center gap-2 border-b border-[#0065FF]/40 bg-[#0A2E76] px-3 text-white shadow-lg"
            >
              <button
                type="button"
                disabled={controlBusy}
                onClick={() => void control("playback")}
                aria-label={ended ? "Assistir novamente" : paused ? "Retomar vídeo" : "Pausar vídeo"}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                {ended ? <RotateCcw size={18} /> : paused ? <Play size={18} /> : <Pause size={18} />}
              </button>

              {soundRetry ? (
                <button
                  type="button"
                  onClick={() => void enableSound()}
                  className="h-10 flex-1 text-sm font-semibold text-white"
                >
                  Toque para ativar o som
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="Voltar ao vídeo na página"
                  onClick={backToVideo}
                  className="flex h-10 flex-1 items-center justify-center gap-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Maximize2 size={16} aria-hidden="true" /> Voltar ao vídeo
                </button>
              )}

              {speedControl}

              <button
                type="button"
                aria-label="Fechar vídeo minimizado"
                onClick={() => void dismissMini()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <X size={18} aria-hidden="true" />
              </button>

              {controlError && (
                <p role="alert" className="absolute inset-x-0 top-full bg-[#0A2E76] p-2 text-center text-xs text-white">
                  {controlError}
                </p>
              )}

              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-white/20">
                <div
                  className="h-full origin-left bg-[#4D9BFF]"
                  style={{ transform: `scaleX(${visualProgress})` }}
                />
              </div>
            </div>,
            document.body,
          )}

        {soundRetry && phase === "active" && !compact && (
          <button
            type="button"
            onClick={() => void enableSound()}
            className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-[#0A2E76]/95 px-5 py-3 font-semibold text-white"
          >
            Toque para ativar o som
          </button>
        )}

        {mini && !compact && (
          <div className="absolute right-2 top-2 z-20 flex gap-1">
            <button
              type="button"
              aria-label="Voltar ao vídeo na página"
              onClick={backToVideo}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#0A2E76]/90 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <Maximize2 size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Fechar vídeo minimizado"
              onClick={() => void dismissMini()}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#0A2E76]/90 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        )}

        {phase === "active" && !compact && (
          <div
            data-testid="sales-video-controls"
            className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3"
          >
            <div className="flex gap-1 rounded-full border border-white/25 bg-[#0A2E76]/90 p-1 text-white">
              <button
                type="button"
                disabled={controlBusy}
                onClick={() => void control("playback")}
                aria-label={ended ? "Assistir novamente" : paused ? "Retomar vídeo" : "Pausar vídeo"}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
              >
                {ended ? (
                  <RotateCcw size={19} aria-hidden="true" />
                ) : paused ? (
                  <Play size={19} aria-hidden="true" />
                ) : (
                  <Pause size={19} aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                disabled={controlBusy}
                onClick={() => void control("sound")}
                aria-label={muted ? "Ativar som" : "Silenciar vídeo"}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
              >
                {muted ? <VolumeX size={19} aria-hidden="true" /> : <Volume2 size={19} aria-hidden="true" />}
              </button>
            </div>

            {speedControl}

            {controlError && (
              <p role="alert" className="absolute bottom-full mb-2 rounded-lg bg-[#0A2E76]/95 p-2 text-xs text-white">
                {controlError}
              </p>
            )}
          </div>
        )}

        {phase !== "active" && (
          <div
            className={`absolute inset-0 flex items-center justify-center p-4 ${
              phase === "preview" || phase === "resume"
                ? "bg-[#0A2E76]/30"
                : "bg-gradient-to-b from-[#0A2E76]/80 to-[#061B47]/90"
            }`}
          >
            {phase === "loading" && (
              <div
                role="status"
                className="flex w-60 flex-col items-center gap-4 rounded-2xl border border-white/20 bg-[#0A2E76]/80 p-6 text-white backdrop-blur-md"
              >
                <div className="h-3 w-full animate-pulse rounded-full bg-white/25" />
                <div className="h-3 w-3/4 animate-pulse rounded-full bg-white/15" />
                <span className="text-sm">Preparando o vídeo…</span>
              </div>
            )}

            {phase === "preview" && (
              <button
                type="button"
                onClick={activate}
                data-testid="button-video-unmute"
                className="group flex max-w-sm flex-col items-center gap-1.5 rounded-2xl border border-white/30 bg-[#0A2E76]/85 px-7 py-5 text-center text-white shadow-xl backdrop-blur-md transition-colors hover:border-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:px-10 sm:py-6"
                aria-label="Seu vídeo já começou. Clique para ouvir desde o início"
              >
                <VolumeX className="mb-1 h-7 w-7 text-[#8FBEFF]" aria-hidden="true" />
                <span className="font-heading text-lg font-bold sm:text-2xl">
                  Seu vídeo já começou
                </span>
                <span className="text-sm text-[#8FBEFF] sm:text-base">Clique para ouvir</span>
              </button>
            )}

            {phase === "resume" && (
              <div
                role="group"
                aria-label="Retomar vídeo"
                className="flex max-w-sm flex-col items-center gap-1 rounded-2xl border border-white/30 bg-[#0A2E76]/95 p-3 text-center text-white shadow-xl backdrop-blur-md sm:gap-3 sm:p-6"
              >
                <p className="font-heading text-lg font-bold sm:text-xl">Continuar de onde parou?</p>
                <p className="text-sm text-[#CFE0FF]">Você parou em {formatTime(resumeAt ?? 0)}.</p>
                <button
                  type="button"
                  onClick={() => void startWithSound(resumeAt ?? 0)}
                  className="w-full rounded-full bg-[#0065FF] px-5 py-2.5 font-bold text-white hover:bg-[#3D85FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Continuar assistindo
                </button>
                <button
                  type="button"
                  onClick={() => void startWithSound(0)}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm text-white underline underline-offset-4 hover:text-[#8FBEFF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Começar do início
                </button>
              </div>
            )}

            {(phase === "blocked" || phase === "error") && (
              <div className="flex max-w-sm flex-col items-center gap-1 rounded-2xl border border-white/25 bg-[#0A2E76]/90 p-3 text-center text-white backdrop-blur-md sm:gap-3 sm:p-6">
                {phase === "error" ? (
                  <AlertCircle className="h-7 w-7 text-[#8FBEFF]" aria-hidden="true" />
                ) : (
                  <Play className="h-7 w-7 text-[#8FBEFF]" aria-hidden="true" />
                )}
                <p className="font-heading text-lg font-bold">
                  {phase === "error"
                    ? "Não foi possível carregar o vídeo"
                    : "O vídeo está pronto para você"}
                </p>
                <p className="text-sm text-[#CFE0FF]">
                  {phase === "error"
                    ? "Verifique sua conexão e tente novamente."
                    : "Seu navegador impediu a reprodução automática."}
                </p>
                <button
                  type="button"
                  onClick={
                    phase === "error"
                      ? () => setAttempt((value) => value + 1)
                      : () => void requestPreview()
                  }
                  className="rounded-full bg-[#0065FF] px-6 py-2.5 font-bold text-white hover:bg-[#3D85FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {phase === "error" ? "Tentar novamente" : "Reproduzir vídeo"}
                </button>
              </div>
            )}
          </div>
        )}

        <div
          role="progressbar"
          aria-label="Progresso do vídeo"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          data-testid="sales-video-progress"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1.5 bg-white/20"
          title="Indicador visual não proporcional ao tempo"
        >
          <div
            className="h-full origin-left bg-gradient-to-r from-[#8FBEFF] to-[#0065FF] transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `scaleX(${visualProgress})` }}
          />
        </div>
      </div>
    </div>
  );
}
