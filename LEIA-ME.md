# Site do Nelson Neto Team

Site novo para https://nelsonnetoteam.com.br/ (consultoria online de treino e dieta), feito em dez/2026 com foco em
**aparecer melhor no Google**. HTML, CSS e JavaScript puros; para gerar as páginas só precisa do Python (sem instalar nada).

- Demonstração: https://divinadigital.github.io/nelsonneto-demo/ (não aparece no Google de propósito)
- Painel: https://divinadigital.github.io/nelsonneto-demo/admin/

## Rodar no computador
```
python server.py 5550
```
Abra http://127.0.0.1:5550/ · painel em http://127.0.0.1:5550/admin/ (no Claude: configuração `nelsonneto`).

## Como funciona
| Pasta / arquivo | O que é |
|---|---|
| `dados/site.json` | **Todo o conteúdo**: contato, textos, preços, equipe, perguntas, páginas de objetivo e artigos. Editado pelo painel. |
| `tools/montar.py` | Lê o `site.json` e escreve as páginas prontas em `publico/` (todo o texto já vai no HTML, que é o que o Google lê melhor). |
| `assets/` | Estilos (`css/site.css`), efeitos (`js/site.js`), medição (`js/medicao.js`), fontes e fotos (WebP em 3 tamanhos). |
| `admin/` | Painel. |
| `publico/` | Resultado gerado. Nunca edite à mão: rode `python tools/montar.py`. |
| `.htaccess` | Para a Hostinger: páginas de erro, https sem www, cache, compressão, manutenção. |

`python tools/montar.py --demo` gera a versão da demonstração (endereços em `/nelsonneto-demo/`, sem indexar e sem medição).
O GitHub Actions (`.github/workflows/publicar.yml`) roda isso sozinho a cada alteração no repositório.

## Páginas (endereços)
`/` · `/consultoria-online-treino-e-dieta/` (mesmo endereço do site antigo) · `/consultoria-online-emagrecimento/` ·
`/consultoria-online-hipertrofia/` · `/personal-online-treino-em-casa/` · `/personal-trainer-online-exterior/` · `/equipe/` ·
`/blog/` e `/blog/<artigo>/` · `/bio/` (link da bio do Instagram, fora do Google) · erros `400 401 403 404 410 500 503` · `sitemap.xml`, `robots.txt`, `feed.xml`, `llms.txt`.

## SEO incluído
- Título e descrição próprios por página (o painel tem a aba **Conferência de SEO** que mede o tamanho e mostra a prévia do Google).
- Dados estruturados (schema.org): empresa, serviço com os 4 planos, equipe com registros (CREF, CRN, CRM, CRP), perguntas,
  migalhas e artigos.
- Endereço canônico, Open Graph (imagem `assets/img/og.jpg`), sitemap com datas, RSS do blog e `llms.txt` para buscas com IA.
- Fotos em WebP com tamanhos certos para celular e computador; fontes no próprio site; a inicial caiu de 490 KB para ~55 KB.
- Ligação interna entre inicial, consultoria, objetivos, equipe e artigos.

## Painel (`/admin/`)
1. **Neste computador**: com o `server.py` ligado. Salva o `site.json`, guarda cópia em `tools/copias/` e gera as páginas na hora.
2. **Publicar no site (GitHub)**: com uma chave (token) do repositório com *Contents: Read and write*. Grava o `site.json`
   e o site atualiza em 1 a 2 minutos.

Formato dos campos de lista (perguntas, benefícios, etapas): primeira linha = título/pergunta, linhas de baixo = texto,
uma linha em branco entre um item e outro. Artigos: `## ` vira subtítulo, `- ` vira item, `**negrito**`, `[texto](endereço)`.
**Não mude o endereço de artigos e páginas depois de publicados** (o Google perde o link).

## Efeitos e seções especiais
- **Abertura com a logo**: 1 vez por visita; não roda para robôs do Google nem com "reduzir movimento"; tocar pula. A logo é recortada
  em peças por `python tools/abertura.py` (precisa de Pillow e numpy; só rode de novo se a logo mudar). Para testar de novo, feche a aba.
  `?sem-abertura` no endereço desliga.
- **Foto do topo da inicial**: Nelson recortado (`nelson-recorte`) sobre um palco verde com anéis em órbita. Se trocar por uma foto
  com fundo, o palco continua atrás dela.
- **Avaliações do Google** (painel → Avaliações do Google): textos reais copiados do perfil (5,0 · 112 avaliações em 04/12/2026).
  Os filtros procuram as palavras-chave em cada texto; filtros com menos de 2 avaliações somem. Não há marcação de nota para o Google
  (o Google não mostra estrelas de autoavaliação).
- **Planos**: o desconto em % e a economia em R$ são calculados sozinhos comparando com o plano mensal.
- **Faixas de chamada (CTA)** no meio das páginas e **método em ciclo** (anel com o ponto que percorre as etapas; texto em painel → Como funciona → Ritmo).

## Preços
Valores mais altos das duas páginas antigas (decisão de 04/12/2026): Mensal R$ 400 · Trimestral 3x R$ 300 · Semestral 6x R$ 250 ·
Anual 12x R$ 180. Ao mudar preço no painel, confira também as perguntas que citam valores.

## Ir para a Hostinger (quando aprovado)
1. Em `.github/workflows/publicar.yml` troque `--demo` por nada **ou** gere no computador com `python tools/montar.py`.
2. Envie o conteúdo de `publico/` (incluindo `.htaccess`) para `public_html` da Hostinger.
3. No Google Search Console: envie `https://nelsonnetoteam.com.br/sitemap.xml` e peça indexação da inicial e da consultoria.
4. Os códigos do Google Tag Manager e do Clarity continuam os mesmos (Painel → Avisos e medição).
Para o painel publicar direto na Hostinger, ligue o deploy por Git da Hostinger a este repositório (sem `--demo`).

## Para conferir antes de ir ao ar
- Os 4 artigos do blog foram escritos como ponto de partida: revisar com o Nelson e a Ana Laura (nutrição).
- Avaliações: atualizar a lista de vez em quando no painel (copiar do Google Maps).
- Link da bio: colocar `https://nelsonnetoteam.com.br/bio/` no Instagram (os cliques chegam no Analytics como instagram / bio).
- Títulos: Archivo Expanded (grátis, Google Fonts). A Posterama 2001 (comercial, Monotype, do site antigo) ficou só nos detalhes: selos e rótulos. Confirmar que a licença dela cobre o site.
- Fotos: há poucas imagens de treino/comida; fotos novas da equipe e de alunos (com autorização) deixam as páginas mais fortes.
