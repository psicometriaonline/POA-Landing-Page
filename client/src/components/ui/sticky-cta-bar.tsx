import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";
import { PlansLink } from "@/components/ui/plans-link";

/**
 * Barra fixa de CTA no rodapé, só no celular.
 *
 * Aparece quando o CTA do hero sai da tela: enquanto ele está visível, a
 * barra seria redundante e ainda roubaria altura da primeira dobra. Em
 * páginas sem hero (Sobre, Termos) ela aparece de imediato, e em /planos não
 * aparece — ali o visitante já está onde a barra levaria.
 *
 * A classe no body é o que reserva o espaço dela: o rodapé da página e os
 * três elementos flutuantes (WhatsApp, miniatura do vídeo e aviso de prova
 * social) se deslocam a partir da variável definida em index.css.
 */
export function StickyCtaBar() {
  const [location] = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (location === "/planos") {
      setVisible(false);
      return;
    }

    const heroCta = document.querySelector('[data-testid="button-hero-cta"]');

    // Sem CTA de hero na página, a barra é a única chamada: mostra direto.
    if (!heroCta) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(heroCta);
    return () => observer.disconnect();
  }, [location]);

  useEffect(() => {
    document.body.classList.toggle("poa-has-bottom-bar", visible);
    return () => document.body.classList.remove("poa-has-bottom-bar");
  }, [visible]);

  return (
    <div
      data-testid="sticky-cta-bar"
      className={`poa-bottom-bar fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EA] bg-white/95 backdrop-blur-md transition-transform duration-300 md:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <div className="px-4 py-3">
        <PlansLink data-testid="button-sticky-cta">
          <span className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0065FF] font-heading font-semibold text-white">
            Ver planos
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </PlansLink>
      </div>
    </div>
  );
}
