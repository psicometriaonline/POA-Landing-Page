import { Button } from "@/components/ui/button";
import { PlansLink } from "@/components/ui/plans-link";
import { SalesVideo } from "@/components/sections/sales-video";

/**
 * TEMPORÁRIO — seleção de layout para avaliação: /?hero=b mostra a variante
 * centralizada. Assim que a escolha estiver feita, resta só o layout escolhido
 * e este seletor sai.
 */
function heroVariant(): "a" | "b" {
  if (typeof window === "undefined") return "a";
  return new URLSearchParams(window.location.search).get("hero") === "b" ? "b" : "a";
}

function LiveBadge({ className = "" }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E2E5EA] text-[#0A2E76] text-body-sm shadow-sm ${className}`}
    >
      <span className="relative flex h-3 w-3">
        <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
      </span>
      <span className="font-medium">783 pesquisadores online agora</span>
    </div>
  );
}

function HeroCta({ full = false }: { full?: boolean }) {
  return (
    <PlansLink data-testid="button-hero-cta">
      <Button
        size="lg"
        className={`h-12 bg-[#0065FF] text-white border-[#0065FF] font-semibold px-8 whitespace-nowrap ${
          full ? "w-full sm:w-auto" : ""
        }`}
      >
        Quero entrar para a Academy
      </Button>
    </PlansLink>
  );
}

/**
 * Variante A — duas colunas: texto e CTA à esquerda, vídeo à direita.
 * O CTA fica na dobra no desktop sem depender da altura do vídeo. No celular
 * a ordem passa a ser título, vídeo e CTA, para o vídeo aparecer cedo.
 */
function HeroTwoColumns() {
  return (
    <section
      data-testid="section-hero"
      className="relative overflow-hidden pt-24 pb-8 lg:pt-28 lg:pb-14"
      style={{ backgroundColor: "#f1f1f1" }}
    >
      {/*
        Um único <SalesVideo> no DOM: duplicá-lo por breakpoint montaria dois
        players do Vimeo ao mesmo tempo. A posição muda pelo grid — no celular
        a ordem do código já entrega título, vídeo e CTA.
      */}
      <div className="mx-auto grid w-full max-w-7xl gap-y-5 px-6 md:px-10 lg:grid-cols-2 lg:items-center lg:gap-x-12">
        <div className="lg:col-start-1 lg:row-start-1">
          <LiveBadge className="mb-5" />
          <h1 className="text-display-sm xl:text-display text-[#0A2E76] font-heading leading-[1.1]">
            Aprenda análise de dados e{" "}
            <span className="text-[#0065FF]">nunca mais dependa dos outros</span>{" "}
            para rodar as suas análises.
          </h1>
        </div>

        <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <SalesVideo />
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          {/* No celular o parágrafo empurraria o CTA para fora da dobra. */}
          <p className="hidden lg:block text-body-lg text-[hsl(215,15%,45%)] max-w-xl mb-6 leading-relaxed">
            Criamos a maior formação da América Latina para você desenvolver total
            autonomia e ser capaz de publicar nas melhores revistas da sua área.
          </p>
          <HeroCta full />
        </div>
      </div>
    </section>
  );
}

/**
 * Variante B — coluna única centralizada, com o vídeo como peça principal e o
 * CTA logo abaixo dele. O parágrafo sai do caminho para proteger a dobra.
 */
function HeroCentered() {
  return (
    <section
      data-testid="section-hero"
      className="relative overflow-hidden pt-24 pb-10 md:pt-28 md:pb-14"
      style={{ backgroundColor: "#f1f1f1" }}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-6 text-center">
        <LiveBadge className="mb-4" />

        <h1 className="text-display-sm md:text-[2.75rem] text-[#0A2E76] font-heading mb-5 leading-[1.1] max-w-3xl">
          Aprenda análise de dados e{" "}
          <span className="text-[#0065FF]">nunca mais dependa dos outros</span>{" "}
          para rodar as suas análises.
        </h1>

        <div className="w-full max-w-3xl mb-5">
          <SalesVideo />
        </div>

        <HeroCta />

        <p className="mt-4 text-body text-[hsl(215,15%,45%)] max-w-xl leading-relaxed">
          A maior formação em pesquisa quantitativa da América Latina.
        </p>
      </div>
    </section>
  );
}

export function HeroSection() {
  return heroVariant() === "b" ? <HeroCentered /> : <HeroTwoColumns />;
}
