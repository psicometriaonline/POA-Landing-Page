import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Helmet } from "react-helmet-async";
import { HeroSection } from "@/components/sections/hero-section";

const TrustSection = lazy(() => import("@/components/sections/trust-section").then(m => ({ default: m.TrustSection })));
const ToolsSection = lazy(() => import("@/components/sections/tools-section"));
const HubSection = lazy(() => import("@/components/sections/hub-section"));
const SupportSection = lazy(() => import("@/components/sections/support-section"));
const CertificateSection = lazy(() => import("@/components/sections/certificate-section"));
const CtaSection = lazy(() => import("@/components/sections/cta-section"));
const FaqSection = lazy(() => import("@/components/sections/faq-section"));

function DeferredSection({
  children,
  minHeight,
  targetId,
}: {
  children: ReactNode;
  minHeight: number;
  targetId?: string;
}) {
  const [visible, setVisible] = useState(false);
  const markerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || visible) return;

    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={markerRef}
      id={visible ? undefined : targetId}
      style={visible ? undefined : { minHeight }}
    >
      {visible ? (
        <Suspense fallback={<div style={{ minHeight }} aria-hidden="true" />}>
          {children}
        </Suspense>
      ) : null}
    </div>
  );
}

export default function Home() {
  return (
    <main data-testid="page-home">
      <Helmet>
        <title>Psicometria Online Academy — Plataforma de Pesquisa Quantitativa</title>
        <meta name="description" content="A maior plataforma de formação em pesquisa quantitativa da América Latina. Cursos, ferramentas estatísticas e suporte para pesquisadores." />
        <meta property="og:title" content="Psicometria Online Academy — Plataforma de Pesquisa Quantitativa" />
        <meta property="og:description" content="A maior plataforma de formação em pesquisa quantitativa da América Latina. Cursos, ferramentas estatísticas e suporte para pesquisadores." />
        <meta property="og:url" content="https://academy-po.psicometriaonline.com.br/" />
      </Helmet>
      <HeroSection />
      <Suspense fallback={<div className="min-h-[200px]" />}>
        <TrustSection />
      </Suspense>
      <DeferredSection minHeight={900} targetId="ferramentas">
        <ToolsSection />
      </DeferredSection>
      <DeferredSection minHeight={1200} targetId="cursos">
        <HubSection />
      </DeferredSection>
      <DeferredSection minHeight={700} targetId="suporte">
        <SupportSection />
      </DeferredSection>
      <DeferredSection minHeight={900}>
        <CertificateSection />
      </DeferredSection>
      <DeferredSection minHeight={700}>
        <CtaSection />
      </DeferredSection>
      <DeferredSection minHeight={700}>
        <FaqSection />
      </DeferredSection>
    </main>
  );
}
