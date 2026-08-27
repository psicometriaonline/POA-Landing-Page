import { Button } from "@/components/ui/button";
import heroImg from "@assets/optimized/Hero_1773535655024.webp";
import { PlansLink } from "@/components/ui/plans-link";

export function HeroSection() {
  return (
    <section
      data-testid="section-hero"
      className="relative flex flex-col lg:flex-row min-h-[520px] overflow-hidden"
    >
      {/* Left panel */}
      <div
        className="flex-1 flex items-center pt-20"
        style={{ backgroundColor: "#f1f1f1" }}
      >
        <div className="w-full px-6 md:px-10 lg:pl-10 xl:pl-16 lg:pr-10 py-10 md:py-12 lg:max-w-[620px] lg:ml-auto">
          <div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E2E5EA] text-[#0A2E76] text-body-sm mb-5 shadow-sm">
              <span className="relative flex h-3 w-3">
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <span className="font-medium">783 pesquisadores online agora</span>
            </div>
          </div>

          <h1 className="text-display-sm md:text-display text-[#0A2E76] font-heading mb-4 leading-[1.1]">
            Aprenda análise de dados e{" "}
            <span className="text-[#0065FF]">nunca mais dependa dos outros</span>{" "}
            para rodar as suas análises.
          </h1>

          <p className="text-body-lg text-[hsl(215,15%,45%)] max-w-xl mb-6 leading-relaxed">
            Criamos a maior formação da América Latina para você desenvolver total autonomia e ser capaz de publicar nas melhores revistas da sua área.
          </p>

          <div className="flex flex-col gap-2 mb-4">
            <div className="flex w-full max-w-lg">
              <PlansLink data-testid="button-hero-cta">
                <Button
                  size="lg"
                  className="w-full sm:w-auto h-12 bg-[#0065FF] text-white border-[#0065FF] font-semibold px-8 whitespace-nowrap"
                >
                  Quero entrar para a Academy
                </Button>
              </PlansLink>
            </div>
          </div>

        </div>
      </div>

      {/* Right panel — phone mockup */}
      <div
        className="hidden lg:block flex-1 relative"
        style={{ backgroundColor: "#f1f1f1" }}
      >
        <picture>
          <source media="(min-width: 1024px)" srcSet={heroImg} />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
            alt="Plataforma Psicometria Online Academy no celular com cursos de análise de dados"
            {...({ fetchpriority: "high" } as Record<string, string>)}
            width={1568}
            height={2688}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 h-full w-auto object-contain object-bottom"
          />
        </picture>
      </div>
    </section>
  );
}
