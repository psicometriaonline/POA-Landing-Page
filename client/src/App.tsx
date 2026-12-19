import { useEffect, lazy, Suspense, useState } from "react";
import { Switch, Route, useLocation } from "wouter";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CheckoutProvider } from "@/components/checkout/checkout-provider";
import { captureTracking } from "@/lib/checkout";
import Home from "@/pages/home";

// Guarda os UTMs (e o src) da URL de entrada antes de qualquer navegação,
// para a origem do tráfego não se perder até o checkout.
captureTracking();

const Sobre = lazy(() => import("@/pages/sobre"));
const Planos = lazy(() => import("@/pages/planos"));
const Termos = lazy(() => import("@/pages/termos"));
const Privacidade = lazy(() => import("@/pages/privacidade"));
const NotFound = lazy(() => import("@/pages/not-found"));
const WhatsAppButton = lazy(() =>
  import("@/components/ui/whatsapp-button").then((module) => ({
    default: module.WhatsAppButton,
  })),
);
const StickyCtaBar = lazy(() =>
  import("@/components/ui/sticky-cta-bar").then((module) => ({
    default: module.StickyCtaBar,
  })),
);
const SocialProofToast = lazy(() =>
  import("@/components/ui/social-proof-toast").then((module) => ({
    default: module.SocialProofToast,
  })),
);

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    if (!window.location.hash) {
      window.scrollTo({ top: 0 });
    }
  }, [location]);
  return null;
}

function Router() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/sobre" component={Sobre} />
        <Route path="/planos" component={Planos} />
        <Route path="/legal/termos" component={Termos} />
        <Route path="/legal/privacidade" component={Privacidade} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function DeferredExtras() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;
    const show = () => setReady(true);

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(show, { timeout: 2500 });
    } else {
      timer = globalThis.setTimeout(show, 1500);
    }

    return () => {
      if (timer) globalThis.clearTimeout(timer);
      if (idleId && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, []);

  if (!ready) return null;
  return (
    <Suspense fallback={null}>
      <StickyCtaBar />
      <WhatsAppButton />
      <SocialProofToast />
    </Suspense>
  );
}

function App() {
  return (
    <CheckoutProvider>
      <ScrollToTop />
      <Header />
      <Router />
      <Footer />
      <DeferredExtras />
    </CheckoutProvider>
  );
}

export default App;
