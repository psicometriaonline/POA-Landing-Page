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

## Entrega e terceiros

Na versão publicada anterior à segunda rodada, os assets com hash já recebem
cache imutável de um ano e são entregues com Brotli pelo proxy. Cinco amostras
via HTTP tiveram TTFB entre 43 ms e 134 ms; o TTFB de campo de 1,2 s inclui
condições reais de rede, dispositivo, localização e inicialização da aplicação.

O GTM e o Umami permanecem assíncronos desde o HTML inicial para não perder
pageviews curtos. A otimização adicional de terceiros deve ser feita no
container GTM: manter pageview/analytics essenciais imediatos, eliminar tags
duplicadas ou obsoletas, restringir triggers amplos e retirar Custom HTML,
listeners ou pixels que não precisam executar em todas as páginas.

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
- GTM e Umami continuam assíncronos e registrando visitas desde a entrada
- UTMs, evento `lead_captured` e preenchimento do checkout foram preservados
- A nova aba da Hotmart continua sendo aberta antes de qualquer operação assíncrona

## Validação

- `npm run check`: aprovado
- `npm run build`: aprovado
- Revisão visual da home e da página de planos: aprovada
- Revisão técnica final: aprovada sem bloqueios

Uma nova medição do PageSpeed deve ser feita na URL publicada depois do deploy.
Os dados de campo do Chrome levam tempo para refletir a nova versão; a comparação
imediata deve usar os dados de laboratório e, posteriormente, os dados reais.