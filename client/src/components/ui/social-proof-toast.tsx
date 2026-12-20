import { useEffect, useRef, useState } from "react";
import { Check, Eye, X } from "lucide-react";

const FIRST_NAMES = [
  "William", "Carolina", "Arthur", "Fernando", "Gabriel", "Mariana", "Lucas",
  "Beatriz", "Rafael", "Juliana", "Pedro", "Larissa", "Gustavo", "Camila",
  "Bruno", "Amanda", "Felipe", "Letícia", "Rodrigo", "Patrícia", "Thiago",
  "Fernanda", "Matheus", "Aline", "Vinícius", "Bruna", "Leonardo", "Carla",
  "Daniel", "Vanessa", "Eduardo", "Priscila", "Marcelo", "Renata", "André",
  "Tatiane", "Ricardo", "Sabrina", "Henrique", "Débora", "Caio", "Natália",
  "Diego", "Isabela", "Murilo", "Jéssica", "Otávio", "Raquel", "Vitor",
  "Manuela", "Igor", "Bianca", "Leandro", "Adriana", "Fábio", "Cláudia",
];

const LAST_NAMES = [
  "Pessoa", "Neves", "Medeiros", "Silva", "Santos", "Oliveira", "Souza",
  "Lima", "Pereira", "Costa", "Almeida", "Ferreira", "Rodrigues", "Gomes",
  "Martins", "Araújo", "Barbosa", "Ribeiro", "Carvalho", "Teixeira", "Cardoso",
  "Rocha", "Dias", "Nascimento", "Moreira", "Mendes", "Freitas", "Cavalcanti",
  "Monteiro", "Azevedo", "Correia", "Pinto", "Macedo", "Batista", "Andrade",
  "Nogueira", "Moraes", "Vieira", "Ramos", "Castro", "Duarte", "Camargo",
];

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInterval() {
  return (40 + Math.random() * 45) * 1000;
}

/**
 * Faixa plausível de visitantes simultâneos conforme a hora local de quem
 * está vendo a página: baixa na madrugada, alta no horário comercial.
 */
function viewersRange(hour: number): [number, number] {
  if (hour >= 9 && hour < 19) return [15, 23];
  if (hour >= 19 && hour < 23) return [10, 17];
  if (hour >= 6 && hour < 9) return [8, 14];
  return [4, 8];
}

/**
 * O número caminha em passos pequenos a partir do anterior, em vez de ser
 * sorteado de novo a cada aparição: saltar de 23 para 15 entre dois avisos
 * entregaria que o dado é inventado.
 */
function nextViewers(previous: number): number {
  const [min, max] = viewersRange(new Date().getHours());
  if (previous === 0) return min + Math.floor(Math.random() * (max - min + 1));

  // O passo nunca é zero e reflete nos extremos. Truncar fazia o número
  // grudar no limite da faixa; com o zero incluído, ele repetia o valor
  // anterior em 30% das aparições, contra 6% a 12% agora.
  const passos = [-2, -1, 1, 2];
  let proximo = previous + passos[Math.floor(Math.random() * passos.length)];
  if (proximo > max) proximo = max - (proximo - max);
  if (proximo < min) proximo = min + (min - proximo);
  return Math.min(max, Math.max(min, proximo));
}

type ToastKind = "purchase" | "viewers";

export function SocialProofToast() {
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ToastKind>("viewers");
  const [viewers, setViewers] = useState(0);
  const lastNameRef = useRef("");
  const kindRef = useRef<ToastKind>("purchase");
  const viewersRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];

    const schedule = (delay: number) => {
      const t = window.setTimeout(() => {
        if (cancelled) return;

        // Os dois avisos dividem o mesmo canto, então se alternam: mostrados
        // juntos, um cobriria o outro.
        const proximo: ToastKind =
          kindRef.current === "purchase" ? "viewers" : "purchase";
        kindRef.current = proximo;
        setKind(proximo);

        if (proximo === "purchase") {
          let full = "";
          do {
            full = `${randomItem(FIRST_NAMES)} ${randomItem(LAST_NAMES)}`;
          } while (full === lastNameRef.current);
          lastNameRef.current = full;
          setName(full);
        } else {
          viewersRef.current = nextViewers(viewersRef.current);
          setViewers(viewersRef.current);
        }

        setVisible(true);

        const hideT = window.setTimeout(() => {
          if (cancelled) return;
          setVisible(false);
          schedule(randomInterval());
        }, 4000);
        timers.push(hideT);
      }, delay);
      timers.push(t);
    };

    schedule(10000);

    return () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  return (
    <div
      aria-live="polite"
      style={{ bottom: "calc(var(--poa-bottom-bar) + 1.25rem)" }}
      className={`fixed left-5 z-50 transition-all duration-700 ease-in-out ${
        visible
          ? "translate-x-0 opacity-100"
          : "-translate-x-24 opacity-0 pointer-events-none"
      }`}
      data-testid="toast-social-proof"
    >
      <div className="poa-social-toast flex items-start gap-3 bg-white rounded-xl shadow-xl ring-1 ring-black/5 pl-3 pr-2.5 py-3 w-[19rem] max-w-[calc(100vw-2.5rem)]">
        <div className="w-10 h-10 rounded-full bg-[#0065FF] text-white flex items-center justify-center font-semibold shrink-0">
          {kind === "purchase" ? name.charAt(0) : <Eye className="w-5 h-5" />}
        </div>

        {kind === "purchase" ? (
          <div className="min-w-0 flex-1">
            <p
              className="text-sm font-semibold text-[#0A2E76] leading-tight truncate"
              data-testid="text-social-proof-name"
            >
              {name}
            </p>
            <p className="text-xs text-[hsl(215,15%,45%)] leading-snug mt-0.5">
              Acabou de adquirir a{" "}
              <span className="font-semibold text-[#0A2E76]">
                Psicometria Online Academy
              </span>
            </p>
            <div className="flex items-center gap-1 mt-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={3} />
              <span className="text-[11px] text-emerald-600 font-medium">
                compra verificada
              </span>
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            {/* 13px e não 14: a 14 a frase quebra e deixa "página" sozinha
                na segunda linha, mesmo com o número de dois dígitos. */}
            <p
              className="text-[13px] font-semibold text-[#0A2E76] leading-tight"
              data-testid="text-social-proof-viewers"
            >
              {viewers} pessoas vendo esta página
            </p>
            <p className="text-xs text-[hsl(215,15%,45%)] leading-snug mt-0.5">
              agora mesmo
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="text-[11px] text-emerald-600 font-medium">
                online agora
              </span>
            </div>
          </div>
        )}
        <button
          onClick={() => setVisible(false)}
          className="text-[hsl(215,15%,65%)] hover:text-[hsl(215,15%,40%)] transition-colors shrink-0"
          data-testid="button-close-social-proof"
          aria-label="Fechar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
