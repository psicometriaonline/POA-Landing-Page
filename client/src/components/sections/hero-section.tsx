import { Button } from "@/components/ui/button";
import { PlansLink } from "@/components/ui/plans-link";
import { SalesVideo } from "@/components/sections/sales-video";

/**
 * Hero com o vídeo de vendas como peça central.
 *
 * A ordem — título, vídeo, CTA — é deliberada: o CTA precisa continuar na
 * primeira dobra, e é a altura do vídeo que ameaça isso. Por isso a largura do
 * vídeo é limitada também pela altura disponível da janela (ver index.css),
 * e o parágrafo fica depois do CTA, fora do caminho.
 */
export function HeroSection() {
  return (
    <section
      data-testid="section-hero"
      className="relative overflow-hidden pt-24 pb-10 md:pt-28 md:pb-14"
      style={{ backgroundColor: "#f1f1f1" }}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-6 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E2E5EA] text-[#0A2E76] text-body-sm shadow-sm mb-4">
          <span className="relative flex h-3 w-3">
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </span>
          <span className="font-medium">783 pesquisadores online agora</span>
        </div>

        {/* Reduzido nas telas estreitas: a 2,75rem o título ocupa cinco linhas
            num iPhone SE e leva o CTA para fora da dobra. */}
        <h1 className="text-[1.9rem] sm:text-display-sm md:text-[2.75rem] text-[#0A2E76] font-heading mb-5 leading-[1.1] max-w-3xl">
          Aprenda análise de dados e{" "}
          <span className="text-[#0065FF]">nunca mais dependa dos outros</span>{" "}
          para rodar as suas análises.
        </h1>

        <div className="poa-hero-video w-full mb-5">
          <SalesVideo />
        </div>

        <PlansLink data-testid="button-hero-cta">
          <Button
            size="lg"
            className="h-12 bg-[#0065FF] text-white border-[#0065FF] font-semibold px-8 whitespace-nowrap"
          >
            Quero entrar para a Academy
          </Button>
        </PlansLink>

        <p className="mt-4 text-body text-[hsl(215,15%,45%)] max-w-xl leading-relaxed">
          A maior formação em pesquisa quantitativa da América Latina.
        </p>
      </div>
    </section>
  );
}
