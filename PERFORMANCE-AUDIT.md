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

| Recurso | Antes | Depois | Redução |
| --- | ---: | ---: | ---: |
| JavaScript inicial | 386,77 KB | 209,75 KB | 45,8% |
| JavaScript inicial (gzip) | 130,16 KB | 69,16 KB | 46,9% |
| CSS inicial | 154,30 KB | 107,46 KB | 30,4% |
| Pacote público aproximado | 8,1 MB | 3,3 MB | 59,3% |

O formulário de lead e telefone internacional passou a ser entregue separadamente:

- Modal: 69,27 KB de JavaScript (25,09 KB gzip)
- Estilos do modal/telefone: 47,04 KB (25,21 KB gzip)

Esses recursos deixam de fazer parte do carregamento inicial e só são buscados
quando o visitante escolhe um plano.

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