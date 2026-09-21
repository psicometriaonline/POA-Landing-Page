# Pop-up de planos e checkout Hotmart

Esta é uma cópia dos arquivos do projeto, não uma aplicação independente.
Não substitua configurações de outro projeto sem adaptá-las.
Nenhum segredo, arquivo .env ou dado de leads está incluído.

## Arquivos principais

- client/src/components/checkout/lead-capture-modal.tsx: pop-up completo, validação, envio do lead e redirecionamento.
- client/src/components/checkout/lead-capture-modal.css: estilos do formulário e telefone.
- client/src/components/checkout/checkout-provider.tsx: contexto para abrir o pop-up de qualquer botão.
- client/src/lib/checkout.ts: ofertas, URL Hotmart, telefone e persistência de UTMs.
- shared/lead-schema.ts: tipos, validação e tags dos planos.
- client/src/components/ui/dialog.tsx e client/src/lib/utils.ts: dependências locais do diálogo.

As imagens, fontes, CSS global e configurações de referência também estão incluídos.
O arquivo CODIGO-COMPLETO.md reúne os fontes textuais integralmente para consulta.

## Uso no React

```tsx
import { CheckoutProvider, useCheckout } from
  "./components/checkout/checkout-provider";
import { captureTracking } from "./lib/checkout";

// Executar na entrada, antes que a navegação remova UTMs da URL.
captureTracking();

function BotaoComprar() {
  const { openCheckout } = useCheckout();
  return (
    <button onClick={() => openCheckout("pro", "anual")}>
      Adquirir plano Pro
    </button>
  );
}

export default function Pagina() {
  return (
    <CheckoutProvider>
      <BotaoComprar />
    </CheckoutProvider>
  );
}
```

Planos aceitos: master, pro, premium.
Periodicidades aceitas: mensal, anual.

## Dependências e configuração

O frontend usa React, React DOM, TypeScript, Tailwind CSS, tailwindcss-animate,
lucide-react, react-phone-input-2, @radix-ui/react-dialog, clsx e tailwind-merge.
O esquema compartilhado usa Zod.
Consulte package.json para as versões utilizadas neste projeto.

Os aliases precisam apontar para:
- @/ -> client/src/
- @shared/ -> shared/
- @assets/ -> attached_assets/

Inclua os componentes novos no content do Tailwind. O recorte de diretórios
da configuração atual é específico deste projeto.
Carregue os estilos globais e a fonte DM Sans. A pasta client/public/fonts
contém os arquivos da fonte; configure @font-face com URLs válidas no destino.
O CSS do telefone é importado pelo próprio componente.

## Pré-preenchimento na Hotmart

buildCheckoutUrl seleciona a oferta pelo plano e periodicidade e monta:
- off: código da oferta.
- name: nome.
- email: e-mail.
- phoneac: DDD brasileiro.
- phonenumber: número brasileiro sem DDD e sem DDI.
- src e parâmetros utm_*: origem do tráfego.

Nome e e-mail são enviados para todos os países. O telefone é enviado apenas
para o Brasil; para outros países fica vazio no checkout para evitar DDI incorreto.
Os valores são codificados com encodeURIComponent, inclusive espaços como %20.

O produto e as seis ofertas são os atuais da Academy. Para outro produto,
altere CHECKOUT_BASE e CHECKOUT_OFFERS em client/src/lib/checkout.ts.

## Ordem de envio

1. Valida os campos.
2. Abre a nova aba sincronamente dentro do clique, antes de qualquer await.
3. Mostra a mensagem de redirecionamento nessa aba.
4. Faz POST /api/leads, com timeout de 5 segundos.
5. Dispara os eventos e monta o link Hotmart.
6. Redireciona a aba; se bloqueada/fechada, usa a janela atual.

Não mova window.open para depois do await: isso pode acionar o bloqueador de pop-ups.
A captura de leads e o pré-preenchimento Hotmart são operações diferentes.
O checkout continua mesmo se a captura falhar. O código atual não verifica
response.ok antes de emitir lead_captured; esse evento não prova gravação no CRM.
O envio de nome/e-mail/telefone por query string é o comportamento atual;
esses dados podem ficar no histórico e em registros de URLs. Não registre URLs
completas do checkout em analytics ou logs.

## Backend de captura

Incluídos:
- server/routes.ts: POST /api/leads.
- server/activecampaign.ts: integração CRM.
- server/lead-store.ts: persistência opcional no Postgres.
- server/rate-limit.ts: limite por IP.
- server/log.ts: utilitário de log.
- shared/schema.ts: esquema do banco.

Esse backend precisa de Express e das dependências indicadas em package.json,
incluindo drizzle-orm, pg e drizzle-zod. Configure express.json() antes das rotas
e chame registerRoutes com o servidor HTTP e a aplicação Express.
Verifique a assinatura em server/routes.ts.
Em ambiente com proxy, configure trust proxy de acordo com a infraestrutura.
Se usar banco, provisione as tabelas do esquema; copiá-lo não executa migrações.

As variáveis ACTIVECAMPAIGN_API_URL, ACTIVECAMPAIGN_API_KEY e
ACTIVECAMPAIGN_LIST_ID são configuradas somente no servidor. DATABASE_URL é
necessária se quiser persistência local. Nenhum valor de credencial é fornecido.
Nunca coloque credenciais do ActiveCampaign no frontend.

Os eventos de marketing usam as funções globais existentes da página.
O pacote não instala scripts de Google, Meta ou Umami: configure-os separadamente
se desejar enviar esses eventos, sem duplicar instalações.

## Limites desta entrega

Os fontes foram copiados integralmente do projeto. Não houve alteração do site,
envio de lead de teste, transação Hotmart ou validação em outro ambiente.