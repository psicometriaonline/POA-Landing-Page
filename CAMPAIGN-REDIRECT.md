# Redirecionamento temporário para Black

## Estado atual: campanha encerrada

A chave `enabled` em `server/campaign-redirect.ts` está em `false`.
Após **publicar** esta versão, o domínio volta a exibir a Academy sem
redirecionamento. Até a publicação, permanece o comportamento da versão anterior.

## Ativação em uma futura campanha

Somente se uma nova campanha for autorizada, alterar `enabled` para `true`
(e `destination`, se necessário) e publicar. Quando ativado, o servidor
redireciona GET/HEAD das páginas do host `academy-po.psicometriaonline.com.br`
para `https://black.psicometriaonline.com.br/`.

O status é **302**, com `Cache-Control: no-store, max-age=0`, sem renderizar
a página antiga. Não é uma mudança de DNS. Mantenha este deployment e seu
domínio ativos enquanto precisar do redirecionamento.

Páginas contempladas: `/`, `/index.html`, `/sobre`, `/planos`,
`/legal/termos` e `/legal/privacidade` (também com barra final).
Todas levam à raiz de Black, não ao caminho equivalente.
Rotas desconhecidas continuam com o comportamento original, por segurança.
APIs, arquivos, endpoints técnicos e métodos POST/PUT/PATCH/DELETE/OPTIONS
não são redirecionados. O preview e o domínio `replit.app` continuam normais.

## Preservação dos parâmetros

A query string é anexada sem análise ou reserialização. Isso preserva todos
os parâmetros, sua ordem, chaves repetidas, valores vazios, `+` e `%xx`:

```text
https://academy-po.psicometriaonline.com.br/planos?utm_source=meta&src=promo&sck=abc
https://black.psicometriaonline.com.br/?utm_source=meta&src=promo&sck=abc
```

Não são usados parâmetros como `redirect` para escolher o destino: ele é fixo.
Nenhum corpo de formulário é repassado. O middleware não registra query strings.

Limites:
- Parâmetros precisam estar na URL da requisição. O servidor não acessa UTMs
  antigas que estejam apenas no sessionStorage do navegador.
- Cookies e armazenamento do domínio antigo não são migrados.
- A chegada dos parâmetros ao destino não comprova que analytics ou checkout
  de Black os capturam: essa configuração deve ser validada no site destino.
- O trecho após `#` não é enviado ao servidor; não use fragmentos para UTMs.
- Analytics da página antiga não executam nos acessos redirecionados;
  as visitas devem ser medidas no destino.

## Encerrar a campanha e restaurar a Academy

1. Alterar somente `enabled: true` para `enabled: false` em
   `server/campaign-redirect.ts`.
2. Executar os testes e publicar novamente.
3. Conferir que o domínio antigo responde com a página original, sem `Location`.

Não precisa reverter código, apagar conteúdo ou mudar DNS. A publicação anterior
continua ativa até a nova publicação; editar somente o workspace não desativa
o redirecionamento no site público. Não há data de término automática.

## Verificação

```sh
node --import tsx --test server/campaign-redirect.test.ts
npm run check
npm run build
node --import tsx script/check-campaign-redirect.ts
```

O smoke test usa as rotas e os arquivos reais da build de produção, com
CRM e banco substituídos por stubs para não criar leads nem reprocessar dados.
Confere também que sondagens na raiz com Host interno continuam recebendo 200.
Uma sondagem externa no domínio antigo verá 302, como qualquer visitante;
não a configure para seguir o redirect e medir o destino como se fosse a origem.

Depois de publicar, testar uma URL sem dados pessoais:

```sh
curl -sS -D - -o /dev/null 'https://academy-po.psicometriaonline.com.br/?utm_source=teste&src=campanha&sck=a%2Bb&x=1&x=2'
```

Com a campanha encerrada (estado atual), esperado: `200`, HTML da Academy e nenhum
header `Location`.

Somente com a campanha ativa (`enabled: true`), esperado: `302`, `Cache-Control: no-store, max-age=0` e
`Location: https://black.psicometriaonline.com.br/?utm_source=teste&src=campanha&sck=a%2Bb&x=1&x=2`.
Conferir também `/planos`, HTTPS e HTTP (este pode passar primeiro pela conversão
automática do proxy para HTTPS), e a URL final no navegador. Não enviar leads
reais apenas para testar o redirect.

Os testes locais não comprovam publicação: a validação pública depende
da publicação pelo usuário.