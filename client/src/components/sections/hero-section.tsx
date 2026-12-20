import { Button } from "@/components/ui/button";
import { PlansLink } from "@/components/ui/plans-link";
import { SalesVideo } from "@/components/sections/sales-video";
import alunoVanessa from "@assets/optimized/Vanessa_Cesnik_1771207282488.webp";
import alunoGustavo from "@assets/optimized/Gustavo_Pfister_Pirola_1771207282488.webp";
import alunaFrancine from "@assets/optimized/Francine-Alves_1771207282487.webp";
import alunaWalquiria from "@assets/optimized/Walquiria_de_Andrade_1771207282485.webp";
import alunoMatheus from "@assets/optimized/Matheus_Felix_1771207282486.webp";

/**
 * São alunos reais, os mesmos que assinam depoimentos mais abaixo nesta
 * página — e não rostos genéricos. Uma fileira de desconhecidos insinuando
 * serem alunos diria menos e arriscaria mais.
 */
const alunos = [alunoVanessa, alunoGustavo, alunaFrancine, alunaWalquiria, alunoMatheus];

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
      className="relative overflow-hidden pt-32 pb-10 md:pt-36 md:pb-14"
      style={{ backgroundColor: "#f1f1f1" }}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 sm:px-6 text-center">
        {/*
          Os tamanhos são medidos, não estéticos: o título precisa caber em
          duas linhas no desktop e em no máximo três no celular. Por isso ele
          usa a largura inteira do container (sem max-w) e, no celular, um
          tamanho fluido — num Android de 360px a mesma fonte de um iPhone 14
          quebraria numa quarta linha.
        */}
        <h1 className="text-[clamp(1.25rem,5.6vw,1.5rem)] md:text-[2rem] lg:text-[2.5rem] text-[#0A2E76] font-heading mb-5 leading-[1.1]">
          Aprenda análise de dados e{" "}
          <span className="text-[#0065FF]">nunca mais dependa dos outros</span>{" "}
          para rodar as suas análises.
        </h1>

        {/* Diz o que o vídeo é e por que vale os próximos minutos. Fica
            compacto de propósito: cada linha aqui empurra o CTA para baixo. */}
        <p className="mb-2.5 max-w-2xl text-sm md:text-base text-[hsl(215,15%,45%)] leading-snug">
          Assista a aula e veja como a Academy vai alavancar a tua carreira
          acadêmica
        </p>

        <div className="poa-hero-video w-full mb-5">
          <SalesVideo />
        </div>

        <div
          className="mb-3 flex items-center gap-2.5"
          data-testid="hero-social-proof"
        >
          <div className="flex -space-x-2">
            {alunos.map((foto, i) => (
              <img
                key={i}
                src={foto}
                alt=""
                aria-hidden="true"
                loading="lazy"
                width={28}
                height={28}
                className="h-7 w-7 rounded-full border-2 border-white object-cover"
              />
            ))}
          </div>
          <span className="text-xs font-semibold uppercase tracking-wide text-[hsl(215,15%,45%)]">
            +9 mil alunos
          </span>
        </div>

        <PlansLink data-testid="button-hero-cta">
          <Button
            size="lg"
            className="h-12 bg-[#0065FF] text-white border-[#0065FF] font-semibold px-8 whitespace-nowrap"
          >
            Quero analisar meus próprios dados
          </Button>
        </PlansLink>
      </div>
    </section>
  );
}
