# Código completo do pop-up e integração Hotmart

Consulte LEIA-ME.md antes de integrar. Fontes originais, sem cortes.

## client/src/components/checkout/lead-capture-modal.tsx

```tsx
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import PhoneInput from "react-phone-input-2";
import ptBR from "react-phone-input-2/lang/pt.json";
import "react-phone-input-2/lib/style.css";
import "./lead-capture-modal.css";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  buildCheckoutUrl,
  collectUtm,
  splitBrazilianPhone,
} from "@/lib/checkout";
import type { BillingPeriod, PlanId } from "@shared/lead-schema";
import logoPath from "@assets/optimized/Academy_colorful_1771123552632.webp";
import avatarVanessa from "@assets/optimized/Vanessa_Cesnik_1771207282488.webp";
import avatarGustavo from "@assets/optimized/Gustavo_Pfister_Pirola_1771207282488.webp";
import avatarFrancine from "@assets/optimized/Francine-Alves_1771207282487.webp";

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    umami?: {
      track: (event: string, data?: Record<string, string>) => void;
    };
  }
}

const PLAN_NAMES: Record<PlanId, string> = {
  master: "Master",
  pro: "Pro",
  premium: "Premium",
};

const avatars = [
  { src: avatarVanessa, alt: "Vanessa" },
  { src: avatarGustavo, alt: "Gustavo" },
  { src: avatarFrancine, alt: "Francine" },
];

export interface CheckoutSelection {
  plan: PlanId;
  billing: BillingPeriod;
}

interface LeadCaptureModalProps {
  selection: CheckoutSelection | null;
  onClose: () => void;
}

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
}

/** Conteúdo mostrado na aba aberta enquanto o lead é registrado. */
const REDIRECT_PLACEHOLDER = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>Redirecionando…</title></head>
<body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;
font-family:system-ui,sans-serif;color:#0A2E76;background:#F4F5F7">
Levando você para o pagamento…</body></html>`;

export function LeadCaptureModal({ selection, onClose }: LeadCaptureModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  // `phone` guarda todos os dígitos, incluindo o DDI (padrão da biblioteca).
  const [phone, setPhone] = useState("55");
  const [dialCode, setDialCode] = useState("55");
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const isBrazil = dialCode === "55";
  /** Dígitos do número nacional, sem o DDI. */
  const nationalDigits = phone.replace(/\D/g, "").slice(dialCode.length);

  // Cada abertura começa limpa, inclusive depois de um envio.
  useEffect(() => {
    if (!selection) return;
    setErrors({});
    setSubmitting(false);
    const timer = setTimeout(() => nameRef.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, [selection]);

  function validate(): FieldErrors {
    const found: FieldErrors = {};

    if (name.trim().length < 2) found.name = "Informe seu nome completo";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      found.email = "Informe um e-mail válido";

    if (isBrazil) {
      if (!splitBrazilianPhone(nationalDigits)) found.phone = "Informe DDD e número";
    } else if (nationalDigits.length < 6) {
      found.phone = "Informe seu telefone";
    }

    return found;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selection || submitting) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // A aba precisa ser aberta ainda dentro do gesto de clique, antes de
    // qualquer await — caso contrário o navegador bloqueia o pop-up.
    const tab = window.open("", "_blank");
    tab?.document.write(REDIRECT_PLACEHOLDER);
    tab?.document.close();

    setSubmitting(true);

    const buyer = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      countryCode: dialCode,
      phone: nationalDigits,
    };

    trackMarketingEvent("checkout_started", selection);

    try {
      // Orçamento de tempo no cliente: se a rede travar, o checkout não espera.
      await fetch("/api/leads", {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...buyer,
          plan: selection.plan,
          billing: selection.billing,
          website: honeypot,
          utm: collectUtm(),
          pageUrl: window.location.href,
        }),
      });
    } catch {
      // Uma falha de rede não pode custar a venda: segue para o checkout.
    }

    trackMarketingEvent("lead_captured", selection);

    const url = buildCheckoutUrl(selection.plan, selection.billing, buyer);
    if (tab && !tab.closed) {
      tab.location.href = url;
    } else {
      window.location.href = url;
    }

    setSubmitting(false);
    onClose();
  }

  return (
    <Dialog open={selection !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-[480px] w-[calc(100%-2rem)] max-h-[96vh] overflow-y-auto rounded-2xl sm:rounded-3xl border-[#E2E5EA] bg-white p-4 sm:p-8 gap-0"
        data-testid="modal-lead-capture"
      >
        <img
          src={logoPath}
          alt="Psicometria Online Academy"
          className="hidden sm:block h-7 w-auto"
          loading="eager"
        />

        <div className="mt-1 sm:mt-5 flex items-center gap-3">
          <span className="shrink-0 rounded-full border border-[#0065FF]/25 bg-[#0065FF]/8 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0065FF]">
            O último passo
          </span>
          <div
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E2E5EA]"
            role="presentation"
          >
            <div className="h-full w-[95%] rounded-full bg-[#0065FF]" />
          </div>
          <span className="text-xs font-bold text-[#0065FF]">95%</span>
        </div>

        <DialogTitle className="mt-3 sm:mt-4 font-heading text-[17px] leading-tight font-bold text-[#0A2E76] sm:text-[22px]">
          Você vai aprender análise de dados e{" "}
          <span className="bg-[#0065FF] px-1.5 py-0.5 text-white box-decoration-clone">
            nunca mais vai depender dos outros
          </span>
        </DialogTitle>

        {selection && (
          <span className="mt-2 sm:mt-3 inline-flex w-fit items-center rounded-lg bg-[#F4F5F7] px-2.5 py-1 text-[11px] sm:text-xs font-bold text-[#0A2E76]">
            Plano {PLAN_NAMES[selection.plan]} ·{" "}
            {selection.billing === "anual" ? "Anual" : "Mensal"}
          </span>
        )}

        <p className="mt-2 sm:mt-3 text-[13px] sm:text-sm text-[hsl(215,15%,55%)]">
          Preencha os dados abaixo em menos de 10 segundos.
        </p>

        <form onSubmit={handleSubmit} className="mt-3 sm:mt-4 flex flex-col gap-2.5 sm:gap-3" noValidate>
          <Field error={errors.name}>
            <input
              ref={nameRef}
              type="text"
              autoComplete="name"
              placeholder="Nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass(errors.name)}
              data-testid="input-lead-name"
            />
          </Field>

          <Field error={errors.email}>
            <input
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass(errors.email)}
              data-testid="input-lead-email"
            />
          </Field>

          <Field error={errors.phone}>
            <div
              className={`lead-phone-input ${errors.phone ? "lead-phone-input-error" : ""}`}
              data-testid="input-lead-phone"
            >
              <PhoneInput
                country="br"
                value={phone}
                onChange={(value, data) => {
                  setPhone(value);
                  if (data && "dialCode" in data) setDialCode(data.dialCode);
                }}
                localization={ptBR}
                enableSearch
                disableSearchIcon
                searchPlaceholder="Digite para pesquisar"
                searchNotFound="Nenhum país encontrado"
                preferredCountries={["br", "pt", "ao", "mz", "us"]}
                countryCodeEditable={false}
                masks={{ br: "(..) .....-...." }}
                inputProps={{
                  autoComplete: "tel",
                  "aria-label": "Telefone com código do país",
                }}
              />
            </div>
          </Field>

          {/* Armadilha para bots: invisível e fora da ordem de tabulação. */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
          />

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-[50px] sm:h-[58px] w-full items-center justify-between gap-2 rounded-full bg-[#0065FF] pl-5 sm:pl-6 pr-2 font-heading font-bold text-white transition-colors hover:bg-[#0050CC] disabled:cursor-not-allowed disabled:opacity-70"
            data-testid="button-lead-submit"
          >
            <span className="text-left text-[14px] sm:text-[15px] leading-tight">
              Quero aprender a analisar os meus dados
            </span>
            <span className="animate-cta-grow flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-[#0A2E76]">
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUpRight className="h-4 w-4" />
              )}
            </span>
          </button>
        </form>

        <p className="mt-2 sm:mt-3 text-center text-[11px] sm:text-xs text-[hsl(215,15%,55%)]">
          Você não precisa de nenhum conhecimento prévio
        </p>

        <div className="mt-2.5 sm:mt-4 flex items-center justify-center gap-3 border-t border-[#F4F5F7] pt-2.5 sm:pt-4">
          <div className="flex -space-x-2">
            {avatars.map((avatar) => (
              <img
                key={avatar.alt}
                src={avatar.src}
                alt=""
                loading="lazy"
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-full border-2 border-white object-cover"
              />
            ))}
          </div>
          <span className="text-xs sm:text-sm font-semibold text-[#0A2E76]">
            +10 mil alunos saíram do zero
          </span>
        </div>

        <p className="mt-2 sm:mt-3 text-center text-[10px] sm:text-[11px] leading-snug text-[hsl(215,15%,60%)]">
          Ao continuar, você concorda com a nossa{" "}
          <a
            href="/legal/privacidade"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            Política de Privacidade
          </a>
          .
        </p>
      </DialogContent>
    </Dialog>
  );
}

function trackMarketingEvent(
  event: "checkout_started" | "lead_captured",
  selection: CheckoutSelection,
): void {
  const data = {
    plan: selection.plan,
    billing: selection.billing,
  };

  // Mantém os nomes históricos para qualquer consumidor do dataLayer.
  window.dataLayer?.push({ event, ...data });
  window.umami?.track(event, data);

  if (event === "checkout_started") {
    window.gtag?.("event", "begin_checkout", data);
    window.fbq?.("track", "InitiateCheckout", data);
  } else {
    window.gtag?.("event", "generate_lead", data);
    window.fbq?.("track", "Lead", data);
  }
}

function inputClass(error?: string): string {
  return [
    "h-11 sm:h-[52px] w-full rounded-xl sm:rounded-2xl border bg-[#FAFBFC] px-4 text-sm sm:text-[15px] text-[#0A2E76]",
    "placeholder:text-[hsl(215,15%,60%)] outline-none transition-colors",
    error ? "border-[#F34266]" : "border-[#E2E5EA] focus:border-[#0065FF]",
  ].join(" ");
}

function Field({
  error,
  children,
}: {
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {children}
      {error && (
        <p className="mt-1 pl-1 text-xs text-[#F34266]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

```

## client/src/components/checkout/lead-capture-modal.css

```css
.lead-phone-input .react-tel-input .form-control {
  width: 100%;
  height: 52px;
  border-radius: 1rem;
  border: 1px solid #e2e5ea;
  background: #fafbfc;
  padding-left: 58px;
  font-size: 0.95rem;
  color: #0a2e76;
  font-family: inherit;
}

.lead-phone-input .react-tel-input .form-control:focus {
  border-color: #0065ff;
  box-shadow: none;
}

.lead-phone-input-error .react-tel-input .form-control {
  border-color: #ef4444;
  background: #fef2f2;
}

.lead-phone-input .react-tel-input .flag-dropdown {
  border: none;
  background: transparent;
  border-radius: 1rem 0 0 1rem;
}

.lead-phone-input .react-tel-input .selected-flag {
  width: 50px;
  padding-left: 14px;
  border-radius: 1rem 0 0 1rem;
  background: transparent;
}

.lead-phone-input .react-tel-input .selected-flag:hover,
.lead-phone-input .react-tel-input .selected-flag.open,
.lead-phone-input .react-tel-input .flag-dropdown.open {
  background: transparent;
}

.lead-phone-input .react-tel-input .country-list {
  border-radius: 1rem;
  border: 1px solid #e2e5ea;
  box-shadow: 0 12px 32px rgba(10, 46, 118, 0.12);
  max-height: 240px;
  width: 300px;
}

.lead-phone-input .react-tel-input .country-list .search {
  padding: 10px;
}

.lead-phone-input .react-tel-input .country-list .search-box {
  width: 100%;
  margin-left: 0;
  height: 38px;
  border-radius: 0.75rem;
  border: 1px solid #e2e5ea;
  font-size: 0.875rem;
  padding: 0 12px;
}

.lead-phone-input .react-tel-input .country-list .country {
  padding: 9px 12px;
  font-size: 0.875rem;
  color: #0a2e76;
}

.lead-phone-input .react-tel-input .country-list .country .dial-code {
  color: hsl(215, 15%, 55%);
}

.lead-phone-input .react-tel-input .country-list .country:hover,
.lead-phone-input .react-tel-input .country-list .country.highlight {
  background: #f4f5f7;
}

@media (max-width: 639px) {
  .lead-phone-input .react-tel-input .form-control {
    height: 44px;
    border-radius: 0.75rem;
    font-size: 0.875rem;
  }

  .lead-phone-input .react-tel-input .flag-dropdown,
  .lead-phone-input .react-tel-input .selected-flag {
    border-radius: 0.75rem 0 0 0.75rem;
  }

  .lead-phone-input .react-tel-input .country-list {
    width: 260px;
  }
}

@keyframes ctaGrow {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}

.animate-cta-grow {
  animation: ctaGrow 1.8s ease-in-out infinite;
}
```

## client/src/components/checkout/checkout-provider.tsx

```tsx
import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useState,
} from "react";
import type { BillingPeriod, PlanId } from "@shared/lead-schema";
import type { CheckoutSelection } from "./lead-capture-modal";

const LeadCaptureModal = lazy(() =>
  import("./lead-capture-modal").then((module) => ({
    default: module.LeadCaptureModal,
  })),
);

interface CheckoutContextValue {
  /** Abre o pop-up de cadastro para o plano e a periodicidade escolhidos. */
  openCheckout: (plan: PlanId, billing: BillingPeriod) => void;
}

const CheckoutContext = createContext<CheckoutContextValue | null>(null);

/**
 * Mantém o pop-up de captura montado uma única vez para toda a aplicação, de
 * modo que qualquer botão de compra possa abri-lo.
 */
export function CheckoutProvider({ children }: { children: React.ReactNode }) {
  const [selection, setSelection] = useState<CheckoutSelection | null>(null);

  const openCheckout = useCallback((plan: PlanId, billing: BillingPeriod) => {
    setSelection({ plan, billing });
  }, []);

  const close = useCallback(() => setSelection(null), []);

  return (
    <CheckoutContext.Provider value={{ openCheckout }}>
      {children}
        {selection && (
          <Suspense fallback={null}>
            <LeadCaptureModal selection={selection} onClose={close} />
          </Suspense>
        )}
    </CheckoutContext.Provider>
  );
}

export function useCheckout(): CheckoutContextValue {
  const context = useContext(CheckoutContext);
  if (!context) {
    throw new Error("useCheckout precisa estar dentro de <CheckoutProvider>");
  }
  return context;
}

```

## client/src/lib/checkout.ts

```ts
import type { BillingPeriod, PlanId } from "@shared/lead-schema";

const CHECKOUT_BASE = "https://pay.hotmart.com/K70625495G";

/** Código da oferta Hotmart para cada plano em cada periodicidade. */
const CHECKOUT_OFFERS: Record<PlanId, Record<BillingPeriod, string>> = {
  master: { mensal: "qo0nxh5o", anual: "0jqbbxpi" },
  pro: { mensal: "sagl0t2g", anual: "xt6tt3j3" },
  premium: { mensal: "h5p99vuc", anual: "o16u9wgw" },
};

export interface CountryOption {
  /** ISO 3166-1 alpha-2, usado só como chave do select. */
  iso: string;
  /** Código telefônico do país, em dígitos e sem o "+". */
  dial: string;
  flag: string;
  label: string;
}

/**
 * Países de origem mais frequentes dos alunos. O Brasil vem primeiro por ser o
 * padrão; os demais seguem em ordem alfabética.
 */
export const COUNTRIES: CountryOption[] = [
  { iso: "BR", dial: "55", flag: "🇧🇷", label: "Brasil" },
  { iso: "AO", dial: "244", flag: "🇦🇴", label: "Angola" },
  { iso: "AR", dial: "54", flag: "🇦🇷", label: "Argentina" },
  { iso: "CL", dial: "56", flag: "🇨🇱", label: "Chile" },
  { iso: "CO", dial: "57", flag: "🇨🇴", label: "Colômbia" },
  { iso: "ES", dial: "34", flag: "🇪🇸", label: "Espanha" },
  { iso: "US", dial: "1", flag: "🇺🇸", label: "Estados Unidos" },
  { iso: "FR", dial: "33", flag: "🇫🇷", label: "França" },
  { iso: "IT", dial: "39", flag: "🇮🇹", label: "Itália" },
  { iso: "MX", dial: "52", flag: "🇲🇽", label: "México" },
  { iso: "MZ", dial: "258", flag: "🇲🇿", label: "Moçambique" },
  { iso: "PY", dial: "595", flag: "🇵🇾", label: "Paraguai" },
  { iso: "PE", dial: "51", flag: "🇵🇪", label: "Peru" },
  { iso: "PT", dial: "351", flag: "🇵🇹", label: "Portugal" },
  { iso: "GB", dial: "44", flag: "🇬🇧", label: "Reino Unido" },
  { iso: "UY", dial: "598", flag: "🇺🇾", label: "Uruguai" },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

export interface CheckoutBuyer {
  name: string;
  email: string;
  countryCode: string;
  phone: string;
}

/**
 * Separa DDD e número de um telefone brasileiro (10 ou 11 dígitos).
 * Retorna null quando não há dígitos suficientes para um DDD válido.
 */
export function splitBrazilianPhone(
  digits: string,
): { areaCode: string; number: string } | null {
  const clean = digits.replace(/\D/g, "");
  if (clean.length < 10 || clean.length > 11) return null;
  return { areaCode: clean.slice(0, 2), number: clean.slice(2) };
}

/** Máscara progressiva (00) 0000-0000 / (00) 00000-0000 para números do Brasil. */
export function formatBrazilianPhone(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/**
 * Monta a URL do checkout da Hotmart já pré-populada com os dados do lead.
 *
 * A Hotmart aceita `name`, `email`, `phoneac` (DDD) e `phonenumber`. Não há
 * parâmetro documentado para o código do país: o checkout deduz o DDI pela
 * localização do comprador. Por isso o telefone só é enviado para números do
 * Brasil — em qualquer outro país o número seria interpretado sob um DDI
 * errado, e é preferível deixar o campo vazio a preenchê-lo incorretamente.
 * Nome e e-mail continuam sendo pré-populados em todos os casos.
 */
export function buildCheckoutUrl(
  plan: PlanId,
  billing: BillingPeriod,
  buyer?: CheckoutBuyer,
): string {
  const params: Array<[string, string]> = [];

  const off = CHECKOUT_OFFERS[plan]?.[billing];
  if (off) params.push(["off", off]);

  if (buyer) {
    params.push(["name", buyer.name], ["email", buyer.email]);

    if (buyer.countryCode === DEFAULT_COUNTRY.dial) {
      const parts = splitBrazilianPhone(buyer.phone);
      if (parts) {
        params.push(
          ["phoneac", parts.areaCode],
          ["phonenumber", parts.number],
        );
      }
    }
  }

  const src = originSrc();
  if (src) params.push(["src", src]);

  // Repassa os UTMs da sessão para o checkout: é assim que a origem da venda
  // chega à Hotmart, mesmo que o visitante tenha navegado por outras páginas.
  const utm = collectUtm();
  if (utm) {
    for (const [key, value] of Object.entries(utm)) {
      params.push([key, value]);
    }
  }

  // encodeURIComponent em vez de URLSearchParams: este último codifica espaço
  // como "+", e o checkout precisa receber "%20" para não exibir o sinal.
  const query = params
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");

  return `${CHECKOUT_BASE}?${query}`;
}

/** Repassa a origem do tráfego (src ou utm_source) para o checkout. */
function originSrc(): string | null {
  if (typeof window === "undefined") return null;
  const current = new URLSearchParams(window.location.search);
  const fromUrl = current.get("src");
  if (fromUrl) return fromUrl;
  const stored = readStoredTracking();
  return stored?.src ?? collectUtm()?.utm_source ?? null;
}

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

const TRACKING_STORAGE_KEY = "poa_tracking";

interface StoredTracking {
  utm?: Record<string, string>;
  src?: string;
}

function readStoredTracking(): StoredTracking | null {
  try {
    const raw = sessionStorage.getItem(TRACKING_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredTracking) : null;
  } catch {
    return null;
  }
}

/** Lê os UTMs presentes na URL atual, sem consultar o armazenamento. */
function utmFromUrl(): Record<string, string> | undefined {
  const current = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = current.get(key);
    if (value) utm[key] = value.slice(0, 200);
  }
  return Object.keys(utm).length > 0 ? utm : undefined;
}

/**
 * Captura os UTMs (e o `src`) da URL de entrada e guarda na sessão do
 * navegador. Deve ser chamada uma vez no carregamento do app: a partir daí a
 * origem do tráfego sobrevive à navegação interna, que remove os parâmetros
 * da URL. Uma nova visita com UTMs diferentes sobrescreve os anteriores.
 */
export function captureTracking(): void {
  if (typeof window === "undefined") return;

  const utm = utmFromUrl();
  const src = new URLSearchParams(window.location.search).get("src");
  if (!utm && !src) return;

  const previous = readStoredTracking() ?? {};
  const next: StoredTracking = {
    utm: utm ?? previous.utm,
    src: src ?? previous.src,
  };

  try {
    sessionStorage.setItem(TRACKING_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Sem sessionStorage (modo privado antigo etc.): segue só com a URL.
  }
}

/**
 * UTMs da visita: usa os da URL atual se existirem; senão, os capturados na
 * entrada da sessão. Assim a origem não se perde na navegação interna.
 */
export function collectUtm(): Record<string, string> | undefined {
  if (typeof window === "undefined") return undefined;
  return utmFromUrl() ?? readStoredTracking()?.utm ?? undefined;
}

```

## shared/lead-schema.ts

```ts
import { z } from "zod";

/** Planos vendidos na página /planos. */
export const PLAN_IDS = ["master", "pro", "premium"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Periodicidade selecionada no toggle da página /planos. */
export const BILLING_PERIODS = ["mensal", "anual"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

/**
 * Tags criadas no Active Campaign a cada lead capturado, uma por combinação
 * de plano + periodicidade.
 */
export const LEAD_TAGS: Record<PlanId, Record<BillingPeriod, string>> = {
  master: { mensal: "Lead-Master-Mensal", anual: "Lead-Master-Anual" },
  pro: { mensal: "Lead-Pro-Mensal", anual: "Lead-Pro-Anual" },
  premium: { mensal: "Lead-Premium-Mensal", anual: "Lead-Premium-Anual" },
};

export function leadTagFor(plan: PlanId, billing: BillingPeriod): string {
  return LEAD_TAGS[plan][billing];
}

/** Dígitos do número, sem o código do país e sem máscara. */
const nationalNumber = z
  .string()
  .transform((value) => value.replace(/\D/g, ""))
  .pipe(
    z
      .string()
      .min(6, "Telefone incompleto")
      .max(15, "Telefone inválido"),
  );

export const leadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo")
    .max(120, "Nome muito longo"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("E-mail inválido")
    .max(160, "E-mail muito longo"),
  /** Código do país em dígitos, sem o "+". Ex.: "55" para o Brasil. */
  countryCode: z
    .string()
    .transform((value) => value.replace(/\D/g, ""))
    .pipe(z.string().min(1, "Selecione o país").max(4, "Código inválido")),
  phone: nationalNumber,
  plan: z.enum(PLAN_IDS),
  billing: z.enum(BILLING_PERIODS),
  /**
   * Campo armadilha: preenchido apenas por bots. Aceito na validação de
   * propósito — quem trata é a rota, que responde como sucesso sem gravar nada.
   */
  website: z.string().max(200).optional(),
  utm: z.record(z.string().max(200)).optional(),
  pageUrl: z.string().max(500).optional(),
});

export type LeadInput = z.input<typeof leadSchema>;
export type Lead = z.output<typeof leadSchema>;

```

## client/src/components/ui/dialog.tsx

```tsx
"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"

const Dialog = DialogPrimitive.Root

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
))
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
))
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col space-y-1.5 text-center sm:text-left",
      className
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}

```

## client/src/lib/utils.ts

```ts
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

```

## client/src/index.css

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --button-outline: rgba(0,0,0, .10);
  --badge-outline: rgba(0,0,0, .05);
  --opaque-button-border-intensity: -8;
  --elevate-1: rgba(0,0,0, .03);
  --elevate-2: rgba(0,0,0, .08);
  --background: 210 25% 98%;
  --foreground: 215 25% 12%;
  --border: 210 18% 90%;
  --card: 210 25% 97%;
  --card-foreground: 215 25% 12%;
  --card-border: 210 18% 92%;
  --sidebar: 210 25% 94%;
  --sidebar-foreground: 215 25% 15%;
  --sidebar-border: 210 18% 88%;
  --sidebar-primary: 213 80% 35%;
  --sidebar-primary-foreground: 210 25% 98%;
  --sidebar-accent: 210 18% 86%;
  --sidebar-accent-foreground: 215 25% 15%;
  --sidebar-ring: 213 80% 35%;
  --popover: 210 25% 92%;
  --popover-foreground: 215 25% 12%;
  --popover-border: 210 18% 86%;
  --primary: 213 80% 25%;
  --primary-foreground: 0 0% 100%;
  --secondary: 210 18% 88%;
  --secondary-foreground: 215 25% 15%;
  --muted: 210 15% 90%;
  --muted-foreground: 215 12% 42%;
  --accent: 210 22% 92%;
  --accent-foreground: 215 25% 15%;
  --destructive: 0 84% 38%;
  --destructive-foreground: 0 20% 98%;
  --input: 210 18% 75%;
  --ring: 213 80% 35%;
  --chart-1: 213 80% 25%;
  --chart-2: 195 85% 35%;
  --chart-3: 213 70% 40%;
  --chart-4: 230 80% 38%;
  --chart-5: 200 75% 36%;
  --font-sans: 'DM Sans', system-ui, sans-serif;
  --font-serif: Georgia, serif;
  --font-mono: 'JetBrains Mono', monospace;
  --radius: .5rem;
  --shadow-2xs: 0px 2px 0px 0px hsl(215 25% 12% / 0.00);
  --shadow-xs: 0px 2px 0px 0px hsl(215 25% 12% / 0.00);
  --shadow-sm: 0px 2px 0px 0px hsl(215 25% 12% / 0.00), 0px 1px 2px -1px hsl(215 25% 12% / 0.00);
  --shadow: 0px 2px 0px 0px hsl(215 25% 12% / 0.00), 0px 1px 2px -1px hsl(215 25% 12% / 0.00);
  --shadow-md: 0px 2px 0px 0px hsl(215 25% 12% / 0.00), 0px 2px 4px -1px hsl(215 25% 12% / 0.00);
  --shadow-lg: 0px 2px 0px 0px hsl(215 25% 12% / 0.00), 0px 4px 6px -1px hsl(215 25% 12% / 0.00);
  --shadow-xl: 0px 2px 0px 0px hsl(215 25% 12% / 0.00), 0px 8px 10px -1px hsl(215 25% 12% / 0.00);
  --shadow-2xl: 0px 2px 0px 0px hsl(215 25% 12% / 0.00);
  --tracking-normal: 0em;
  --spacing: 0.25rem;

  --sidebar-primary-border: hsl(var(--sidebar-primary));
  --sidebar-primary-border: hsl(from hsl(var(--sidebar-primary)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --sidebar-accent-border: hsl(var(--sidebar-accent));
  --sidebar-accent-border: hsl(from hsl(var(--sidebar-accent)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --primary-border: hsl(var(--primary));
  --primary-border: hsl(from hsl(var(--primary)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --secondary-border: hsl(var(--secondary));
  --secondary-border: hsl(from hsl(var(--secondary)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --muted-border: hsl(var(--muted));
  --muted-border: hsl(from hsl(var(--muted)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --accent-border: hsl(var(--accent));
  --accent-border: hsl(from hsl(var(--accent)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --destructive-border: hsl(var(--destructive));
  --destructive-border: hsl(from hsl(var(--destructive)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);
}

.dark {
  --button-outline: rgba(255,255,255, .10);
  --badge-outline: rgba(255,255,255, .05);
  --opaque-button-border-intensity: 9;
  --elevate-1: rgba(255,255,255, .04);
  --elevate-2: rgba(255,255,255, .09);
  --background: 215 25% 7%;
  --foreground: 210 18% 92%;
  --border: 215 18% 16%;
  --card: 215 22% 10%;
  --card-foreground: 210 18% 92%;
  --card-border: 215 18% 14%;
  --sidebar: 215 22% 12%;
  --sidebar-foreground: 210 18% 88%;
  --sidebar-border: 215 18% 18%;
  --sidebar-primary: 213 80% 45%;
  --sidebar-primary-foreground: 0 0% 100%;
  --sidebar-accent: 215 18% 18%;
  --sidebar-accent-foreground: 210 18% 92%;
  --sidebar-ring: 213 80% 45%;
  --popover: 215 22% 14%;
  --popover-foreground: 210 18% 92%;
  --popover-border: 215 18% 20%;
  --primary: 213 80% 40%;
  --primary-foreground: 0 0% 100%;
  --secondary: 215 18% 20%;
  --secondary-foreground: 210 18% 92%;
  --muted: 215 15% 18%;
  --muted-foreground: 210 12% 65%;
  --accent: 215 22% 16%;
  --accent-foreground: 210 18% 92%;
  --destructive: 0 84% 32%;
  --destructive-foreground: 0 20% 98%;
  --input: 215 18% 28%;
  --ring: 213 80% 45%;
  --chart-1: 213 80% 55%;
  --chart-2: 195 85% 60%;
  --chart-3: 213 70% 58%;
  --chart-4: 230 80% 62%;
  --chart-5: 200 75% 56%;
  --shadow-2xs: 0px 2px 0px 0px hsl(210 18% 92% / 0.00);
  --shadow-xs: 0px 2px 0px 0px hsl(210 18% 92% / 0.00);
  --shadow-sm: 0px 2px 0px 0px hsl(210 18% 92% / 0.00), 0px 1px 2px -1px hsl(210 18% 92% / 0.00);
  --shadow: 0px 2px 0px 0px hsl(210 18% 92% / 0.00), 0px 1px 2px -1px hsl(210 18% 92% / 0.00);
  --shadow-md: 0px 2px 0px 0px hsl(210 18% 92% / 0.00), 0px 2px 4px -1px hsl(210 18% 92% / 0.00);
  --shadow-lg: 0px 2px 0px 0px hsl(210 18% 92% / 0.00), 0px 4px 6px -1px hsl(210 18% 92% / 0.00);
  --shadow-xl: 0px 2px 0px 0px hsl(210 18% 92% / 0.00), 0px 8px 10px -1px hsl(210 18% 92% / 0.00);
  --shadow-2xl: 0px 2px 0px 0px hsl(210 18% 92% / 0.00);

  --sidebar-primary-border: hsl(var(--sidebar-primary));
  --sidebar-primary-border: hsl(from hsl(var(--sidebar-primary)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --sidebar-accent-border: hsl(var(--sidebar-accent));
  --sidebar-accent-border: hsl(from hsl(var(--sidebar-accent)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --primary-border: hsl(var(--primary));
  --primary-border: hsl(from hsl(var(--primary)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --secondary-border: hsl(var(--secondary));
  --secondary-border: hsl(from hsl(var(--secondary)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --muted-border: hsl(var(--muted));
  --muted-border: hsl(from hsl(var(--muted)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --accent-border: hsl(var(--accent));
  --accent-border: hsl(from hsl(var(--accent)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);

  --destructive-border: hsl(var(--destructive));
  --destructive-border: hsl(from hsl(var(--destructive)) h s calc(l + var(--opaque-button-border-intensity)) / alpha);
}

@layer base {
  * {
    @apply border-border;
  }

  body {
    @apply font-sans antialiased bg-background text-foreground;
  }

  html {
    scroll-behavior: smooth;
  }
}

@layer utilities {
  input[type="search"]::-webkit-search-cancel-button {
    @apply hidden;
  }

  [contenteditable][data-placeholder]:empty::before {
    content: attr(data-placeholder);
    color: hsl(var(--muted-foreground));
    pointer-events: none;
  }

  .no-default-hover-elevate {}
  .no-default-active-elevate {}

  .toggle-elevate::before,
  .toggle-elevate-2::before {
    content: "";
    pointer-events: none;
    position: absolute;
    inset: 0px;
    border-radius: inherit;
    z-index: -1;
  }

  .toggle-elevate.toggle-elevated::before {
    background-color: var(--elevate-2);
  }

  .border.toggle-elevate::before {
    inset: -1px;
  }

  .hover-elevate:not(.no-default-hover-elevate),
  .active-elevate:not(.no-default-active-elevate),
  .hover-elevate-2:not(.no-default-hover-elevate),
  .active-elevate-2:not(.no-default-active-elevate) {
    position: relative;
    z-index: 0;
  }

  .hover-elevate:not(.no-default-hover-elevate)::after,
  .active-elevate:not(.no-default-active-elevate)::after,
  .hover-elevate-2:not(.no-default-hover-elevate)::after,
  .active-elevate-2:not(.no-default-active-elevate)::after {
    content: "";
    pointer-events: none;
    position: absolute;
    inset: 0px;
    border-radius: inherit;
    z-index: 999;
  }

  .hover-elevate:hover:not(.no-default-hover-elevate)::after,
  .active-elevate:active:not(.no-default-active-elevate)::after {
    background-color: var(--elevate-1);
  }

  .hover-elevate-2:hover:not(.no-default-hover-elevate)::after,
  .active-elevate-2:active:not(.no-default-active-elevate)::after {
    background-color: var(--elevate-2);
  }

  .border.hover-elevate:not(.no-hover-interaction-elevate)::after,
  .border.active-elevate:not(.no-active-interaction-elevate)::after,
  .border.hover-elevate-2:not(.no-hover-interaction-elevate)::after,
  .border.active-elevate-2:not(.no-active-interaction-elevate)::after,
  .border.hover-elevate:not(.no-hover-interaction-elevate)::after {
    inset: -1px;
  }

  .text-balance {
    text-wrap: balance;
  }

  .section-padding {
    @apply py-16 md:py-24;
  }

  .section-spacing {
    @apply space-y-16 md:space-y-24;
  }

  .container-narrow {
    @apply max-w-6xl mx-auto px-4 sm:px-6 lg:px-8;
  }
}

@keyframes avatarPulse {
  0%, 90%, 100% { transform: scale(1); }
  95% { transform: scale(1.12); }
}

@keyframes scrollMarquee {
  from { transform: translateX(0); }
  to { transform: translateX(-33.33%); }
}

.animate-scroll-marquee {
  animation: scrollMarquee 30s linear infinite;
}

@media (max-width: 767px) {
  .animate-scroll-marquee {
    animation-duration: 18s;
  }
}

@keyframes whatsappPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(37, 211, 102, 0.55); }
  50% { box-shadow: 0 0 0 10px rgba(37, 211, 102, 0); }
}

.animate-whatsapp-pulse {
  animation: whatsappPulse 2s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }

  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}

```

## tailwind.config.ts

```ts
import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./client/index.html",
    "./client/src/*.{js,jsx,ts,tsx}",
    "./client/src/{hooks,lib,pages}/**/*.{js,jsx,ts,tsx}",
    "./client/src/components/{checkout,layout,sections}/**/*.{js,jsx,ts,tsx}",
    "./client/src/components/ui/{badge,button,card,dialog,input,label,plans-link,separator,sheet,skeleton,social-proof-toast,toast,toggle,tooltip,whatsapp-button}.tsx",
  ],
  theme: {
    extend: {
      borderRadius: {
        lg: ".5625rem", /* 9px */
        md: ".375rem", /* 6px */
        sm: ".1875rem", /* 3px */
      },
      colors: {
        // Flat / base colors (regular buttons)
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
          border: "hsl(var(--card-border) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "hsl(var(--popover) / <alpha-value>)",
          foreground: "hsl(var(--popover-foreground) / <alpha-value>)",
          border: "hsl(var(--popover-border) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
          border: "var(--primary-border)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
          border: "var(--secondary-border)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
          border: "var(--muted-border)",
        },
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
          border: "var(--accent-border)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
          border: "var(--destructive-border)",
        },
        ring: "hsl(var(--ring) / <alpha-value>)",
        chart: {
          "1": "hsl(var(--chart-1) / <alpha-value>)",
          "2": "hsl(var(--chart-2) / <alpha-value>)",
          "3": "hsl(var(--chart-3) / <alpha-value>)",
          "4": "hsl(var(--chart-4) / <alpha-value>)",
          "5": "hsl(var(--chart-5) / <alpha-value>)",
        },
        sidebar: {
          ring: "hsl(var(--sidebar-ring) / <alpha-value>)",
          DEFAULT: "hsl(var(--sidebar) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-foreground) / <alpha-value>)",
          border: "hsl(var(--sidebar-border) / <alpha-value>)",
        },
        "sidebar-primary": {
          DEFAULT: "hsl(var(--sidebar-primary) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-primary-foreground) / <alpha-value>)",
          border: "var(--sidebar-primary-border)",
        },
        "sidebar-accent": {
          DEFAULT: "hsl(var(--sidebar-accent) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-accent-foreground) / <alpha-value>)",
          border: "var(--sidebar-accent-border)"
        },
        status: {
          online: "rgb(34 197 94)",
          away: "rgb(245 158 11)",
          busy: "rgb(239 68 68)",
          offline: "rgb(156 163 175)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
        heading: ["'DM Sans'", "var(--font-sans)"],
      },
      fontSize: {
        "display": ["3.5rem", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "700" }],
        "display-sm": ["2.75rem", { lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "700" }],
        "heading-1": ["2.25rem", { lineHeight: "1.2", letterSpacing: "-0.01em", fontWeight: "700" }],
        "heading-2": ["1.875rem", { lineHeight: "1.25", letterSpacing: "-0.01em", fontWeight: "600" }],
        "heading-3": ["1.5rem", { lineHeight: "1.3", fontWeight: "600" }],
        "body-lg": ["1.125rem", { lineHeight: "1.65" }],
        "body": ["1rem", { lineHeight: "1.65" }],
        "body-sm": ["0.875rem", { lineHeight: "1.5" }],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;

```

## package.json

```json
{
  "name": "rest-express",
  "version": "1.0.0",
  "type": "module",
  "license": "MIT",
  "scripts": {
    "dev": "NODE_ENV=development tsx server/index.ts",
    "build": "tsx script/build.ts",
    "start": "NODE_ENV=production node dist/index.cjs",
    "check": "tsc",
    "db:push": "drizzle-kit push"
  },
  "dependencies": {
    "@hookform/resolvers": "^3.10.0",
    "@jridgewell/trace-mapping": "^0.3.25",
    "@radix-ui/react-accordion": "^1.2.4",
    "@radix-ui/react-alert-dialog": "^1.1.7",
    "@radix-ui/react-aspect-ratio": "^1.1.3",
    "@radix-ui/react-avatar": "^1.1.4",
    "@radix-ui/react-checkbox": "^1.1.5",
    "@radix-ui/react-collapsible": "^1.1.4",
    "@radix-ui/react-context-menu": "^2.2.7",
    "@radix-ui/react-dialog": "^1.1.7",
    "@radix-ui/react-dropdown-menu": "^2.1.7",
    "@radix-ui/react-hover-card": "^1.1.7",
    "@radix-ui/react-label": "^2.1.3",
    "@radix-ui/react-menubar": "^1.1.7",
    "@radix-ui/react-navigation-menu": "^1.2.6",
    "@radix-ui/react-popover": "^1.1.7",
    "@radix-ui/react-progress": "^1.1.3",
    "@radix-ui/react-radio-group": "^1.2.4",
    "@radix-ui/react-scroll-area": "^1.2.4",
    "@radix-ui/react-select": "^2.1.7",
    "@radix-ui/react-separator": "^1.1.3",
    "@radix-ui/react-slider": "^1.2.4",
    "@radix-ui/react-slot": "^1.2.0",
    "@radix-ui/react-switch": "^1.1.4",
    "@radix-ui/react-tabs": "^1.1.4",
    "@radix-ui/react-toast": "^1.2.7",
    "@radix-ui/react-toggle": "^1.1.3",
    "@radix-ui/react-toggle-group": "^1.1.3",
    "@radix-ui/react-tooltip": "^1.2.0",
    "@tanstack/react-query": "^5.60.5",
    "@types/compression": "^1.8.1",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "cmdk": "^1.1.1",
    "compression": "^1.8.1",
    "connect-pg-simple": "^10.0.0",
    "date-fns": "^3.6.0",
    "drizzle-orm": "^0.39.3",
    "drizzle-zod": "^0.7.0",
    "embla-carousel-react": "^8.6.0",
    "express": "^5.0.1",
    "express-session": "^1.18.1",
    "framer-motion": "^11.13.1",
    "input-otp": "^1.4.2",
    "lucide-react": "^0.453.0",
    "memorystore": "^1.6.7",
    "next-themes": "^0.4.6",
    "passport": "^0.7.0",
    "passport-local": "^1.0.0",
    "pg": "^8.16.3",
    "react": "^18.3.1",
    "react-day-picker": "^8.10.1",
    "react-dom": "^18.3.1",
    "react-helmet-async": "^3.0.0",
    "react-hook-form": "^7.55.0",
    "react-icons": "^5.4.0",
    "react-phone-input-2": "^2.15.1",
    "react-resizable-panels": "^2.1.7",
    "recharts": "^2.15.2",
    "tailwind-merge": "^2.6.0",
    "tailwindcss-animate": "^1.0.7",
    "tw-animate-css": "^1.2.5",
    "vaul": "^1.1.2",
    "wouter": "^3.3.5",
    "ws": "^8.18.0",
    "zod": "^3.24.2",
    "zod-validation-error": "^3.4.0"
  },
  "devDependencies": {
    "@replit/vite-plugin-cartographer": "^0.4.4",
    "@replit/vite-plugin-dev-banner": "^0.1.1",
    "@replit/vite-plugin-runtime-error-modal": "^0.0.3",
    "@tailwindcss/typography": "^0.5.15",
    "@tailwindcss/vite": "^4.1.18",
    "@types/connect-pg-simple": "^7.0.3",
    "@types/express": "^5.0.0",
    "@types/express-session": "^1.18.0",
    "@types/node": "20.19.27",
    "@types/passport": "^1.0.16",
    "@types/passport-local": "^1.0.38",
    "@types/react": "^18.3.11",
    "@types/react-dom": "^18.3.1",
    "@types/ws": "^8.5.13",
    "@vitejs/plugin-react": "^4.7.0",
    "autoprefixer": "^10.4.20",
    "drizzle-kit": "^0.31.8",
    "esbuild": "^0.25.0",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.17",
    "tsx": "^4.20.5",
    "typescript": "5.6.3",
    "vite": "^7.3.0"
  },
  "overrides": {
    "drizzle-kit": {
      "@esbuild-kit/esm-loader": "npm:tsx@^4.20.4"
    }
  },
  "optionalDependencies": {
    "bufferutil": "^4.0.8"
  }
}

```

## server/routes.ts

```ts
import type { Express } from "express";
import { createServer, type Server } from "http";
import { leadSchema, leadTagFor } from "@shared/lead-schema";
import * as activeCampaign from "./activecampaign";
import * as leadStore from "./lead-store";
import { rateLimit } from "./rate-limit";
import { log } from "./log";

/**
 * Tempo máximo que a requisição espera pelas integrações. Estourado o prazo, a
 * resposta sai assim mesmo e o trabalho continua em segundo plano: o lead nunca
 * fica preso esperando o CRM para chegar ao checkout.
 */
const INTEGRATION_BUDGET_MS = 4000;

/** Oculta o e-mail nos logs — só o suficiente para identificar um registro. */
function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  return `${user.slice(0, 2)}***@${domain}`;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const missing = activeCampaign.missingConfig();
  if (missing.length > 0) {
    log(
      `Active Campaign incompleto, leads não serão sincronizados. Faltando: ${missing.join(", ")}`,
      "leads",
    );
  }
  if (!leadStore.isEnabled()) {
    log("DATABASE_URL ausente: leads não serão gravados localmente.", "leads");
  }

  // Reprocessa em segundo plano os leads que ficaram sem sincronizar com o
  // Active Campaign (reinício no meio do envio, falha transitória etc.).
  if (activeCampaign.isConfigured() && leadStore.isEnabled()) {
    void (async () => {
      try {
        const pending = await leadStore.listUnsynced();
        if (pending.length === 0) return;
        log(`reprocessando ${pending.length} lead(s) não sincronizado(s)`, "leads");

        for (const record of pending) {
          try {
            await activeCampaign.registerLead({
              name: record.name,
              email: record.email,
              countryCode: record.countryCode,
              phone: record.phone,
              plan: record.plan as Parameters<typeof leadTagFor>[0],
              billing: record.billing as Parameters<typeof leadTagFor>[1],
            });
            await leadStore.markCrmStatus(record.id, "ok");
          } catch (error) {
            log(
              `reprocessamento falhou para ${maskEmail(record.email)}: ${error}`,
              "leads",
            );
            await leadStore.markCrmStatus(record.id, "error").catch(() => undefined);
          }
        }
      } catch (error) {
        log(`erro no reprocessamento de leads: ${error}`, "leads");
      }
    })();
  }

  app.post(
    "/api/leads",
    rateLimit({ windowMs: 60_000, max: 10 }),
    async (req, res) => {
      const parsed = leadSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          message: "Dados inválidos.",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const lead = parsed.data;

      // Campo armadilha preenchido: é bot. Responde como sucesso para não
      // entregar o mecanismo, mas não grava nem sincroniza nada.
      if (lead.website) {
        return res.json({ ok: true });
      }

      const work = (async () => {
        let leadId: string | null = null;

        try {
          leadId = await leadStore.saveLead({
            name: lead.name,
            email: lead.email,
            countryCode: lead.countryCode,
            phone: lead.phone,
            plan: lead.plan,
            billing: lead.billing,
            tag: leadTagFor(lead.plan, lead.billing),
            utm: lead.utm ?? null,
            pageUrl: lead.pageUrl ?? null,
          });
        } catch (error) {
          log(`falha ao gravar lead localmente: ${error}`, "leads");
        }

        if (!activeCampaign.isConfigured()) return;

        try {
          await activeCampaign.registerLead(lead);
          if (leadId) await leadStore.markCrmStatus(leadId, "ok");
        } catch (error) {
          log(
            `falha ao sincronizar ${maskEmail(lead.email)} com o Active Campaign: ${error}`,
            "leads",
          );
          if (leadId) {
            await leadStore
              .markCrmStatus(leadId, "error")
              .catch(() => undefined);
          }
        }
      })();

      // O trabalho segue mesmo se estourar o orçamento de tempo.
      work.catch((error) => log(`erro inesperado no lead: ${error}`, "leads"));

      await Promise.race([
        work,
        new Promise((resolve) => setTimeout(resolve, INTEGRATION_BUDGET_MS)),
      ]);

      return res.json({ ok: true });
    },
  );

  return httpServer;
}

```

## server/activecampaign.ts

```ts
import type { Lead } from "@shared/lead-schema";
import { leadTagFor } from "@shared/lead-schema";

/**
 * Integração com a API v3 do Active Campaign.
 *
 * Todas as chamadas passam por uma fila serializada: a conta tem limite de
 * 5 requisições por segundo e o endpoint de leads pode receber rajadas.
 */

const API_URL = (process.env.ACTIVECAMPAIGN_API_URL ?? "").replace(/\/+$/, "");
const API_KEY = process.env.ACTIVECAMPAIGN_API_KEY ?? "";
const LIST_ID = process.env.ACTIVECAMPAIGN_LIST_ID ?? "";

/** Intervalo mínimo entre chamadas, com folga sobre o limite de 5 req/s. */
const MIN_INTERVAL_MS = 220;
const REQUEST_TIMEOUT_MS = 5000;
const MAX_ATTEMPTS = 3;

export function isConfigured(): boolean {
  return API_URL !== "" && API_KEY !== "" && LIST_ID !== "";
}

/** Descreve o que faltou configurar, para o log de inicialização. */
export function missingConfig(): string[] {
  const missing: string[] = [];
  if (!API_URL) missing.push("ACTIVECAMPAIGN_API_URL");
  if (!API_KEY) missing.push("ACTIVECAMPAIGN_API_KEY");
  if (!LIST_ID) missing.push("ACTIVECAMPAIGN_LIST_ID");
  return missing;
}

let queue: Promise<unknown> = Promise.resolve();

/** Enfileira uma chamada respeitando o intervalo mínimo entre requisições. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.then(
    () => sleep(MIN_INTERVAL_MS),
    () => sleep(MIN_INTERVAL_MS),
  );
  return result;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class ActiveCampaignError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ActiveCampaignError";
  }
}

async function request<T>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> {
  return enqueue(async () => {
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const res = await fetch(`${API_URL}/api/3${path}`, {
          method,
          headers: {
            "Api-Token": API_KEY,
            Accept: "application/json",
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });

        // 429/503 são as respostas do rate limit da conta: vale tentar de novo.
        if (res.status === 429 || res.status === 503) {
          throw new ActiveCampaignError(
            `rate limit (${res.status})`,
            res.status,
          );
        }

        if (!res.ok) {
          const detail = (await res.text()).slice(0, 300);
          throw new ActiveCampaignError(
            `${method} ${path} falhou: ${res.status} ${detail}`,
            res.status,
          );
        }

        return (await res.json()) as T;
      } catch (error) {
        lastError = error;

        const retriable =
          error instanceof ActiveCampaignError
            ? error.status === 429 || error.status === 503
            : true; // abort/rede

        if (!retriable || attempt === MAX_ATTEMPTS) break;
        await sleep(300 * attempt);
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError;
  });
}

interface ContactResponse {
  contact?: { id?: string };
}

interface TagsResponse {
  tags?: Array<{ id?: string; tag?: string }>;
}

/** Cache de IDs de tag: os nomes são fixos, então basta resolver uma vez. */
const tagIdCache = new Map<string, string>();

/** Cria ou atualiza o contato pelo e-mail e devolve o ID. */
async function syncContact(lead: Lead): Promise<string> {
  const [firstName, ...rest] = lead.name.split(/\s+/);

  const data = await request<ContactResponse>("POST", "/contact/sync", {
    contact: {
      email: lead.email,
      firstName,
      lastName: rest.join(" "),
      phone: `+${lead.countryCode}${lead.phone}`,
    },
  });

  const id = data.contact?.id;
  if (!id) throw new ActiveCampaignError("contact/sync não retornou um id");
  return id;
}

/** Inscreve o contato na lista configurada (status 1 = ativo). */
async function addToList(contactId: string): Promise<void> {
  if (!LIST_ID) return;

  await request("POST", "/contactLists", {
    contactList: { list: LIST_ID, contact: contactId, status: 1 },
  });
}

/** Resolve o ID da tag pelo nome, criando-a se ainda não existir. */
async function resolveTagId(name: string): Promise<string> {
  const cached = tagIdCache.get(name);
  if (cached) return cached;

  const found = await request<TagsResponse>(
    "GET",
    `/tags?search=${encodeURIComponent(name)}`,
  );

  // O search é uma busca parcial: só serve o nome idêntico.
  const match = found.tags?.find((tag) => tag.tag === name);
  if (match?.id) {
    tagIdCache.set(name, match.id);
    return match.id;
  }

  const created = await request<{ tag?: { id?: string } }>("POST", "/tags", {
    tag: { tag: name, tagType: "contact", description: "Lead da landing page" },
  });

  const id = created.tag?.id;
  if (!id) throw new ActiveCampaignError(`não foi possível criar a tag ${name}`);

  tagIdCache.set(name, id);
  return id;
}

async function addTag(contactId: string, tagId: string): Promise<void> {
  await request("POST", "/contactTags", {
    contactTag: { contact: contactId, tag: tagId },
  });
}

/**
 * Registra o lead no Active Campaign: cria/atualiza o contato, inscreve na
 * lista e aplica a tag correspondente ao plano e à periodicidade escolhidos.
 */
export async function registerLead(lead: Lead): Promise<void> {
  const contactId = await syncContact(lead);
  const tagId = await resolveTagId(leadTagFor(lead.plan, lead.billing));

  await addToList(contactId);
  await addTag(contactId, tagId);
}

```

## server/lead-store.ts

```ts
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { type InsertLead, type LeadRecord, leads } from "@shared/schema";

/**
 * Persistência dos leads em Postgres. É opcional por natureza: sem
 * DATABASE_URL a aplicação continua funcionando e apenas deixa de guardar a
 * cópia local — nenhuma falha aqui pode impedir o lead de chegar ao checkout.
 */

let db: ReturnType<typeof drizzle> | null = null;
let initialized = false;

function getDb() {
  if (initialized) return db;
  initialized = true;

  const url = process.env.DATABASE_URL;
  if (!url) return null;

  db = drizzle(new Pool({ connectionString: url }));
  return db;
}

export function isEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** Grava o lead e devolve o id gerado, ou null se não houver banco. */
export async function saveLead(lead: InsertLead): Promise<string | null> {
  const client = getDb();
  if (!client) return null;

  const [row] = await client
    .insert(leads)
    .values(lead)
    .returning({ id: leads.id });

  return row?.id ?? null;
}

/** Marca no registro local se o lead chegou ou não ao Active Campaign. */
export async function markCrmStatus(
  id: string,
  status: "ok" | "error",
): Promise<void> {
  const client = getDb();
  if (!client) return;

  await client.update(leads).set({ crmSynced: status }).where(eq(leads.id, id));
}

/**
 * Leads que ainda não chegaram ao Active Campaign ("pending" ou "error"),
 * do mais antigo para o mais novo. Usado no reprocessamento de inicialização.
 */
export async function listUnsynced(limit = 200): Promise<LeadRecord[]> {
  const client = getDb();
  if (!client) return [];

  return client
    .select()
    .from(leads)
    .where(inArray(leads.crmSynced, ["pending", "error"]))
    .orderBy(leads.createdAt)
    .limit(limit);
}

```

## server/rate-limit.ts

```ts
import type { Request, Response, NextFunction } from "express";

interface Bucket {
  hits: number[];
}

/**
 * Rate limit simples por IP, em memória. Não precisa ser distribuído: serve
 * para conter rajadas de um mesmo cliente, não para ser um WAF.
 */
export function rateLimit(options: { windowMs: number; max: number }) {
  const buckets = new Map<string, Bucket>();

  // Evita que o mapa cresça indefinidamente com IPs que não voltam.
  const sweep = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    const stale: string[] = [];
    buckets.forEach((bucket, key) => {
      if (bucket.hits.every((hit) => hit <= cutoff)) stale.push(key);
    });
    stale.forEach((key) => buckets.delete(key));
  }, options.windowMs);
  sweep.unref?.();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const bucket = buckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((hit) => hit > cutoff);

    if (bucket.hits.length >= options.max) {
      buckets.set(key, bucket);
      res.setHeader("Retry-After", Math.ceil(options.windowMs / 1000));
      return res.status(429).json({ message: "Muitas tentativas seguidas." });
    }

    bucket.hits.push(now);
    buckets.set(key, bucket);
    next();
  };
}

```

## server/log.ts

```ts
export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

```

## shared/schema.ts

```ts
import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

/**
 * Cópia local de cada lead capturado no pop-up de checkout. Serve como rede de
 * segurança: se o envio ao Active Campaign falhar, o contato não se perde.
 */
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  countryCode: text("country_code").notNull(),
  phone: text("phone").notNull(),
  plan: text("plan").notNull(),
  billing: text("billing").notNull(),
  tag: text("tag").notNull(),
  utm: jsonb("utm"),
  pageUrl: text("page_url"),
  crmSynced: text("crm_synced").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertLead = typeof leads.$inferInsert;
export type LeadRecord = typeof leads.$inferSelect;

```

## postcss.config.js

```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}

```
