# Auditoria de performance

## Linha de base

Relatório mobile do PageSpeed Insights de 26 de agosto de 2026:

- Performance: 38/100
- Core Web Vitals: reprovado
- LCP de campo: 3,2 s
- INP de campo: 286 ms
- FCP de campo: 2,5 s
- TTFB de campo: 1,2 s
- CLS de campo: 0
- LCP de laboratório: 10,3 s
- Total Blocking Time: 1.160 ms
- Speed Index: 8,6 s

## Comparação do build

| Recurso | Original | 1ª rodada | 2ª rodada | Redução total |
| --- | ---: | ---: | ---: | ---: |
| JavaScript inicial | 386,77 KB | 209,75 KB | 207,84 KB | 46,3% |
| JavaScript inicial (gzip) | 130,16 KB | 69,16 KB | 68,56 KB | 47,3% |
| CSS inicial | 154,30 KB | 107,46 KB | 73,38 KB | 52,4% |
| CSS inicial (gzip) | — | 17,44 KB | 12,60 KB | — |
| Pacote público aproximado | 8,1 MB | 3,3 MB | 3,2 MB | 60,5% |

O formulário de lead e telefone internacional passou a ser entregue separadamente:

- Modal: 69,27 KB de JavaScript (25,09 KB gzip)
- Estilos do modal/telefone: 47,04 KB (25,21 KB gzip)

Esses recursos deixam de fazer parte do carregamento inicial e só são buscados
quando o visitante escolhe um plano.

## Segunda medição publicada

Relatório mobile do PageSpeed Insights de 27 de agosto de 2026:

| Métrica de laboratório | Antes | Após a 1ª rodada | Evolução |
| --- | ---: | ---: | ---: |
| Performance | 38 | 55 | +17 pontos |
| FCP | 2,9 s | 1,4 s | -51,7% |
| LCP | 10,3 s | 9,1 s | -11,7% |
| Total Blocking Time | 1.160 ms | 750 ms | -35,3% |
| Speed Index | 8,6 s | 4,0 s | -53,5% |
| CLS | 0 | 0 | mantido |

Os dados reais continuaram próximos da linha de base — LCP 3,2 s, INP 282 ms,
FCP 2,5 s, TTFB 1,2 s e CLS 0 — porque são agregados em uma janela móvel de
28 dias e ainda incluem majoritariamente visitas às versões anteriores.

O relatório identificou o H1 do hero como elemento de LCP. Ele ainda começava
invisível e aguardava uma animação. Também foram observados aproximadamente
2,1 s de trabalho na thread principal, 1,22 s de avaliação de scripts, 750 ms
de TBT e custo relevante do GTM e das tags executadas por ele.

## Segunda rodada

- Hero completamente estática: selo, H1, descrição, CTA e imagem não aguardam animação
- Contador do hero deixou de manter estado e timer periódicos
- Código de vídeo permanentemente oculto foi retirado do carregamento inicial
- Preload e arquivos da fonte Inter sem uso foram removidos; o primeiro acesso
  deixa de transferir 72,92 KB desnecessários
- Fontes DM Sans passaram a usar uma URL versionada com cache imutável; uma
  futura alteração deve incrementar `/fonts-v1` para uma nova versão
- O CSS inicial passou a considerar apenas componentes de interface realmente
  usados pelo produto, caindo 31,7% nesta rodada
- Seções abaixo da dobra antecipam 200 px no mobile e 600 px no desktop
- IDs de âncora permanecem estáveis antes e depois do carregamento das seções
- A mídia real do hero só é selecionada em viewports desktop
- Logos de header e footer possuem dimensões explícitas

## Terceira medição publicada

Relatório mobile do PageSpeed Insights de 27 de agosto de 2026, às 15:02
(EDT), executado no domínio oficial com Lighthouse 13.4.1, Moto G Power
emulado e rede Slow 4G:

https://pagespeed.web.dev/analysis/https-academy-po-psicometriaonline-com-br/48qxc84w0n?form_factor=mobile

| Métrica de laboratório | Antes | Após a 1ª rodada | Após a 2ª rodada | Evolução total |
| --- | ---: | ---: | ---: | ---: |
| Performance | 38 | 55 | 70 | +32 pontos |
| FCP | 2,9 s | 1,4 s | 1,3 s | -55,2% |
| LCP | 10,3 s | 9,1 s | 8,8 s | -14,6% |
| Total Blocking Time | 1.160 ms | 750 ms | 200 ms | -82,8% |
| Speed Index | 8,6 s | 4,0 s | 3,9 s | -54,7% |
| CLS | 0 | 0 | 0 | mantido |

O score evoluiu **38 → 55 → 70**. O principal ganho desta rodada foi no
Total Blocking Time, que caiu 73,3% em relação à medição anterior. FCP e
Speed Index permaneceram rápidos. O LCP melhorou apenas 300 ms nesta rodada e
continua sendo o limitador do score.

O elemento de LCP continua sendo o H1 do hero (“Aprenda análise de dados…”).
O relatório registrou 1.520 ms de atraso de renderização do elemento. Como o
H1 já é entregue sem animação ou atraso artificial, o resultado reforça que a
próxima investigação deve separar o custo de renderização do app do trabalho
disparado pelas tags de terceiros.

### Custo de terceiros na terceira medição

| Terceiro | Transferência | Thread principal |
| --- | ---: | ---: |
| Google Tag Manager e tags carregadas por ele | 491 KiB | 283 ms |
| Meta/Facebook | 193 KiB | 129 ms |
| Google Analytics legado | 23 KiB | 22 ms |
| Umami | 5 KiB | 2 ms |

Na auditoria de execução de JavaScript, o grupo do Google Tag Manager consumiu
345 ms de CPU (247 ms em avaliação e 94 ms em parse), enquanto o código próprio
consumiu 285 ms. O Meta/Facebook consumiu 170 ms de CPU (122 ms em avaliação e
34 ms em parse). O Umami registrou o pageview com impacto mínimo.

Os dados de campo ainda cobrem 28 de julho a 24 de agosto de 2026 e, portanto,
não refletem esta publicação: LCP 3,2 s, INP 282 ms, FCP 2,5 s, TTFB 1,2 s e
CLS 0.

## Entrega e terceiros

Na versão publicada anterior à segunda rodada, os assets com hash já recebem
cache imutável de um ano e são entregues com Brotli pelo proxy. Cinco amostras
via HTTP tiveram TTFB entre 43 ms e 134 ms; o TTFB de campo de 1,2 s inclui
condições reais de rede, dispositivo, localização e inicialização da aplicação.

Até a segunda rodada, GTM e Umami permaneciam assíncronos desde o HTML inicial.
A medição então indicou que o próximo ganho deveria vir da remoção de tags
duplicadas ou obsoletas, triggers amplos e Custom HTML do caminho crítico.

## Terceira rodada de otimização: carregamento das tags de marketing

O container GTM de 508 KiB foi retirado desta landing page. A inspeção do
container encontrou Universal Analytics legado, múltiplos triggers de campanhas
antigas, templates do Meta e um Custom HTML que repetia o repasse de parâmetros
para a Hotmart — algo que a própria aplicação já faz de forma controlada.

O Umami, com impacto medido de apenas 5 KiB e 2 ms de thread principal, continua
registrando o pageview imediatamente. GA4, Google Ads e Meta passaram a ser
inicializados diretamente, sem o container, e seus scripts são baixados:

- na primeira interação por ponteiro, toque ou teclado; ou
- em período ocioso após o evento `load`, com limite máximo de 3,5 segundos.

As filas de GA4/Ads e Meta existem desde a entrada. A primeira interação que abre
o formulário antecipa o download, antes de o visitante preencher os dados.
`checkout_started` e `lead_captured` também são enviados explicitamente ao
Umami, como `begin_checkout`/`generate_lead` ao Google e como
`InitiateCheckout`/`Lead` ao Meta. UTMs e `src` continuam independentes das tags,
armazenados na sessão e enviados diretamente à API de leads e à Hotmart.

Pré-renderização foi avaliada, mas não adotada nesta rodada. A aplicação atual
é client-side e uma adoção correta exigiria hidratação determinística de rotas,
Helmet, observers e estado, com risco desproporcional para UTMs e checkout.
Depois da nova publicação, ela só deve ser retomada se o código próprio —
separado das tags de terceiros — continuar dominando o LCP.

## Mudanças validadas

- Seções abaixo da dobra são carregadas por proximidade da viewport
- Navegação direta para `#ferramentas`, `#cursos` e `#suporte` foi preservada
- WhatsApp e social proof foram separados do bundle inicial
- Dependências globais sem uso no carregamento inicial foram removidas
- Google Fonts deixou de bloquear a renderização; os títulos usam fontes locais
- A imagem do hero possui dimensões explícitas e prioridade alta
- Atualizações periódicas são pausadas quando a aba fica oculta
- `prefers-reduced-motion` é respeitado
- PNGs legados sem referência deixaram de ser publicados
- Umami continua registrando pageviews desde a entrada; o container GTM foi removido
- GA4, Google Ads e Meta são carregados por interação ou ociosidade
- UTMs, eventos de lead/checkout e preenchimento do checkout foram preservados
- A nova aba da Hotmart continua sendo aberta antes de qualquer operação assíncrona

## Validação

- `npm run check`: aprovado
- `npm run build`: aprovado
- Revisão visual da home e da página de planos: aprovada
- Revisão técnica da terceira rodada confirmou a retirada do container e a
  preservação de pageview, UTMs e eventos diretos
- Na publicação da segunda rodada, o bundle principal foi confirmado no domínio
  oficial com o mesmo hash e tamanho do build local otimizado
- No relatório da segunda rodada, GTM, Meta PageView, Google Analytics e Umami
  foram observados no carregamento real; a terceira rodada substitui o GTM
- UTMs e `src` confirmados no bundle publicado e preservados em
  `sessionStorage` até a montagem da URL da Hotmart
- Endpoint de lead e checkout Hotmart continuam inalterados; o chunk local do
  modal contém os eventos diretos `checkout_started` e `lead_captured`

A medição PageSpeed da terceira rodada só pode ser executada depois que esta
ramificação de tarefa for concluída, integrada ao projeto principal e publicada.
O botão Republish usa corretamente o projeto principal, que não recebe o código
de uma tarefa isolada antes do merge.

Os dados de campo do Chrome levam tempo para refletir a nova versão. Uma nova
leitura após o fechamento da janela móvel deve verificar se o LCP real melhora
e se a aprovação dos Core Web Vitals acompanha o ganho de laboratório.
