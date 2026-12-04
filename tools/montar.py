"""Gera o site do Nelson Neto Team em publico/ a partir de dados/site.json.

Uso:
    python tools/montar.py            -> site para o domínio (endereços a partir de /)
    python tools/montar.py --demo     -> demonstração no GitHub Pages (/nelsonneto-demo/, sem indexar e sem medição)

Todo o texto vai escrito no HTML (bom para o Google). Só biblioteca padrão do Python.
"""
import json, html, re, shutil, struct, sys, pathlib, urllib.parse, datetime

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SAIDA = RAIZ / 'publico'
DEMO = '--demo' in sys.argv
B = '/nelsonneto-demo/' if DEMO else '/'
D = json.loads((RAIZ / 'dados' / 'site.json').read_text(encoding='utf-8'))
DOM = D['site']['dominio'].rstrip('/') + '/'
HOJE = datetime.date.today().isoformat()
VERSAO = datetime.datetime.now().strftime('%Y%m%d%H%M')
ORG_ID = DOM + '#organizacao'


def e(s):
    return html.escape(str(s or ''), quote=True)


def u(caminho=''):
    """endereço interno (respeita a pasta da demo)"""
    return B + caminho.lstrip('/')


def wa(msg=None):
    msg = msg or D['mensagens']['padrao']
    return f"https://wa.me/{D['contato']['whatsapp']}?text={urllib.parse.quote(msg)}"


def preco(v):
    return f'{v:,.0f}'.replace(',', '.')


# ---------------------------------------------------------------- imagens
def dim_webp(p):
    b = p.read_bytes()[:40]
    if b[12:16] == b'VP8 ':
        w, h = struct.unpack('<HH', b[26:30]); return w & 0x3fff, h & 0x3fff
    if b[12:16] == b'VP8L':
        n = struct.unpack('<I', b[21:25])[0]; return (n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1
    if b[12:16] == b'VP8X':
        return int.from_bytes(b[24:27], 'little') + 1, int.from_bytes(b[27:30], 'little') + 1
    return 0, 0


def img(foto, alt, sizes='100vw', cls='', prioridade=False, extra=''):
    """<img> responsiva. 'foto' é a base (assets/img/fotos/nome) ou um arquivo enviado pelo painel."""
    lazy = 'fetchpriority="high" decoding="async"' if prioridade else 'loading="lazy" decoding="async"'
    c = f' class="{cls}"' if cls else ''
    if re.search(r'\.(webp|jpe?g|png|avif|svg)$', foto):
        arq = RAIZ / foto
        w, h = dim_webp(arq) if arq.suffix == '.webp' and arq.exists() else (0, 0)
        wh = f' width="{w}" height="{h}"' if w else ''
        return f'<img src="{u(foto)}" alt="{e(alt)}"{wh}{c} {lazy}{extra}>'
    tams = [(t, RAIZ / f'{foto}-{t}.webp') for t in (480, 960, 1440)]
    tams = [(t, p) for t, p in tams if p.exists()]
    if not tams:
        return f'<img src="{u(foto)}-960.webp" alt="{e(alt)}"{c} {lazy}{extra}>'
    srcset = ', '.join(f'{u(foto)}-{t}.webp {dim_webp(p)[0]}w' for t, p in tams)
    meio = tams[min(1, len(tams) - 1)]
    w, h = dim_webp(meio[1])
    return (f'<img src="{u(foto)}-{meio[0]}.webp" srcset="{srcset}" sizes="{sizes}" alt="{e(alt)}" '
            f'width="{w}" height="{h}"{c} {lazy}{extra}>')


def maior(foto):
    """endereço da maior versão disponível de uma foto"""
    if re.search(r'\.(webp|jpe?g|png)$', foto):
        return u(foto)
    for t in (1440, 960, 480):
        if (RAIZ / f'{foto}-{t}.webp').exists():
            return u(f'{foto}-{t}.webp')
    return u(foto)


def img_abs(foto):
    """endereço absoluto de uma foto (para og:image e dados estruturados)"""
    if re.search(r'\.(webp|jpe?g|png)$', foto):
        return DOM + foto
    for t in (1440, 960, 480):
        if (RAIZ / f'{foto}-{t}.webp').exists():
            return DOM + f'{foto}-{t}.webp'
    return DOM + 'assets/img/og.jpg'


# ---------------------------------------------------------------- texto simples (artigos)
def inline(t):
    t = e(t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)

    def link(m):
        txt, href = m.group(1), html.unescape(m.group(2))
        if re.match(r'^(https?:|mailto:|#)', href):
            return f'<a href="{e(href)}" rel="noopener">{txt}</a>'
        return f'<a href="{u(href)}">{txt}</a>'
    return re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, t)


def markdown(txt):
    out, lista, sumario = [], [], []
    def fecha():
        if lista:
            out.append('<ul>' + ''.join(f'<li>{inline(i)}</li>' for i in lista) + '</ul>'); lista.clear()
    for bloco in re.split(r'\n\s*\n', txt.strip()):
        for linha in bloco.split('\n'):
            linha = linha.rstrip()
            if linha.startswith('- '):
                lista.append(linha[2:]); continue
            fecha()
            if linha.startswith('## '):
                tit = linha[3:].strip(); ident = slug(tit)
                sumario.append((ident, tit))
                out.append(f'<h2 id="{ident}">{inline(tit)}</h2>')
            elif linha.strip():
                out.append(f'<p>{inline(linha)}</p>')
        fecha()
    return '\n'.join(out), sumario


def slug(s):
    import unicodedata
    s = unicodedata.normalize('NFD', str(s).lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:70]


def palavras(txt):
    return len(re.findall(r'\w+', re.sub(r'<[^>]+>', ' ', txt)))


# ---------------------------------------------------------------- blocos repetidos
ICONE_WA = ('<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z"/></svg>')
SETA = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6"/></svg>'
CHECK = '<svg class="ico-check" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
XIS = '<svg class="ico-x" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>'


def btn_wa(texto='Falar no WhatsApp', msg=None, cls='btn btn-pri', evento='whatsapp'):
    return (f'<a class="{cls}" href="{e(wa(msg))}" target="_blank" rel="noopener" data-evento="{e(evento)}" data-magnet>'
            f'{ICONE_WA}<span>{e(texto)}</span></a>')


def titulo_secao(selo, titulo, texto='', ident='', centro=False):
    i = f' id="{ident}"' if ident else ''
    t = f'<p class="lead">{e(texto)}</p>' if texto else ''
    return (f'<header class="sec-cab{" centro" if centro else ""}"><p class="selo">{e(selo)}</p>'
            f'<h2{i} data-linhas>{e(titulo)}</h2>{t}</header>')


def sec_numeros():
    itens = ''.join(
        f'<li><b><span>{e(n["prefixo"])}</span><span data-conta="{n["valor"]}">{n["valor"]}</span><span>{e(n["sufixo"])}</span></b>'
        f'<small>{e(n["rotulo"])}</small></li>' for n in D['numeros'])
    return f'<section class="numeros" aria-label="Números do Nelson Neto Team"><ul class="cont">{itens}</ul></section>'


def sec_paises():
    p = ''.join(f'<span>{e(x)}</span><i aria-hidden="true">•</i>' for x in D['paises'])
    return (f'<div class="faixa-paises" aria-label="Países com alunos: {e(", ".join(D["paises"]))}">'
            f'<div class="faixa-trilho" aria-hidden="true"><div>{p}</div><div>{p}</div></div></div>')


def sec_etapas(selo='Método', titulo='Como a consultoria acontece', texto='Quatro etapas. Sem mistério, sem promessa de transformação em 30 dias.'):
    itens = ''.join(
        f'<li class="etapa"><span class="etapa-n" aria-hidden="true">{i:02d}</span><div><h3>{e(x["titulo"])}</h3><p>{e(x["texto"])}</p></div></li>'
        for i, x in enumerate(D['etapas'], 1))
    return (f'<section class="sec" id="como-funciona"><div class="cont">{titulo_secao(selo, titulo, texto)}'
            f'<ol class="etapas" data-linha>{itens}</ol></div></section>')


def sec_formato():
    linhas = ''.join(f'<div><dt>{e(x["rotulo"])}</dt><dd>{e(x["valor"])}</dd></div>' for x in D['formato'])
    return f'<dl class="formato">{linhas}</dl>'


def card_plano(p, curto=False):
    total = p['vezes'] * p['parcela']
    vezes = f'{p["vezes"]}x de ' if p['vezes'] > 1 else ''
    tot = f'<p class="plano-total">Total de R$ {preco(total)}</p>' if p['vezes'] > 1 else '<p class="plano-total">Pagamento mês a mês</p>'
    inc = [p['protocolos']]
    if p['renovacao']:
        inc.append('Treino e dieta renovados a cada 30 dias')
    if p['desconto']:
        inc.append(p['desconto'])
    lis = ''.join(f'<li>{CHECK}{e(x)}</li>' for x in inc)
    if not curto:
        lis += ''.join(f'<li>{CHECK}{e(x)}</li>' for x in D['planosIncluso'])
    selo = '<span class="plano-selo">Melhor valor</span>' if p['destaque'] else ''
    return (f'<article class="plano{" destaque" if p["destaque"] else ""}" data-spot>{selo}<h3>{e(p["nome"])}</h3>'
            f'<p class="plano-preco"><small>{vezes}R$</small> <b>{preco(p["parcela"])}</b><small>/mês</small></p>{tot}'
            f'<ul class="plano-lista">{lis}</ul>'
            f'{btn_wa("Quero este plano", D["mensagens"]["plano"].replace("{plano}", p["nome"]), "btn btn-pri btn-bloco", "plano-" + p["id"])}</article>')


def sec_planos(curto=False, ident='planos'):
    cards = ''.join(card_plano(p, curto) for p in D['planos'])
    menor = min(p['parcela'] for p in D['planos'])
    inc = '' if not curto else ('<ul class="inclui-todos">' + ''.join(f'<li>{CHECK}{e(x)}</li>' for x in D['planosIncluso']) + '</ul>')
    return (f'<section class="sec sec-planos" id="{ident}"><div class="cont">'
            f'{titulo_secao("Planos e valores", "Quanto custa a consultoria online?", f"Planos a partir de R$ {menor} por mês. Todos têm treino, dieta e acompanhamento diário. Quanto mais longo o plano, menor o valor mensal.", "titulo-planos")}'
            f'{inc}<div class="planos">{cards}</div><p class="nota">{e(D["planosObs"])}</p></div></section>')


def sec_resultados(titulo='Inspiração, superação e muita disciplina'):
    fotos = ''.join(
        f'<li><button type="button" class="res-item" data-lightbox="{maior(r["foto"])}" aria-label="Ampliar: {e(r["alt"])}">'
        f'{img(r["foto"], r["alt"], "(min-width: 900px) 30vw, 80vw")}</button></li>' for r in D['resultados'])
    return (f'<section class="sec sec-resultados" id="resultados"><div class="cont">'
            f'{titulo_secao("Resultados", titulo, "Resultado real de quem seguiu o método com consistência. Arraste para ver mais.")}</div>'
            f'<ul class="resultados" data-arrasta>{fotos}</ul>'
            f'<div class="cont"><p class="nota">Imagens compartilhadas com autorização. Os resultados variam conforme o ponto de partida, a consistência e a adesão de cada aluno.</p>'
            f'<p class="google-nota"><span class="estrelas" aria-hidden="true">★★★★★</span> Nota 5,0 no Google, com mais de 100 avaliações. '
            f'<a href="{e(D["contato"]["avaliacoesGoogle"])}" target="_blank" rel="noopener">Ler as avaliações</a></p></div></section>')


def card_membro(m, nivel=3):
    forma = ''.join(f'<li>{e(x)}</li>' for x in m['formacao'])
    return (f'<article class="membro" data-spot id="{e(m["id"])}"><div class="membro-foto">{img(m["foto"], m["nome"] + " — " + m["cargo"], "(min-width: 900px) 25vw, 50vw")}</div>'
            f'<div class="membro-txt"><p class="membro-reg">{e(m["registro"])}</p><h{nivel}>{e(m["nome"])}</h{nivel}><p class="membro-cargo">{e(m["cargo"])}</p>'
            f'<ul>{forma}</ul></div></article>')


def sec_equipe(titulo='Uma equipe, não um profissional sozinho', link=True):
    cards = ''.join(card_membro(m) for m in D['equipe'])
    mais = f'<p class="sec-mais"><a class="link-seta" href="{u("equipe/")}">Conheça a equipe {SETA}</a></p>' if link else ''
    return (f'<section class="sec" id="equipe"><div class="cont">'
            f'{titulo_secao("Quem acompanha você", titulo, "Personal, nutricionista, médico e psicóloga trabalhando no mesmo plano. Todo mundo se fala: você não vira intermediário entre profissionais que não se conhecem.")}'
            f'<div class="equipe">{cards}</div>{mais}</div></section>')


def sec_objetivos(atual=''):
    cards = ''.join(
        f'<a class="objetivo" data-spot href="{u(o["slug"] + "/")}"><span class="selo">{e(o["selo"])}</span>'
        f'<h3>{e(o["titulo"])}</h3><p>{e(o["intro"][:150].rsplit(" ", 1)[0])}…</p><span class="link-seta">Ver como funciona {SETA}</span></a>'
        for o in D['objetivos'] if o['slug'] != atual)
    return (f'<section class="sec" id="objetivos"><div class="cont">'
            f'{titulo_secao("Para o seu objetivo", "Um plano para cada objetivo", "Homens e mulheres, do iniciante a quem já treina há anos.")}'
            f'<div class="objetivos">{cards}</div></div></section>')


def sec_para_quem():
    s = ''.join(f'<li>{CHECK}{e(x)}</li>' for x in D['paraQuem']['sim'])
    n = ''.join(f'<li>{XIS}{e(x)}</li>' for x in D['paraQuem']['nao'])
    return (f'<section class="sec" id="pra-quem"><div class="cont">{titulo_secao("Para quem", "Para quem essa consultoria foi feita")}'
            f'<div class="duas"><div class="caixa sim"><h3>Funciona quando você:</h3><ul>{s}</ul></div>'
            f'<div class="caixa nao"><h3>Não é a melhor escolha se:</h3><ul>{n}</ul></div></div></div></section>')


def sec_faq(itens, titulo='Perguntas frequentes', selo='Dúvidas'):
    det = ''.join(
        f'<details class="faq-item"><summary><h3>{e(x["p"])}</h3><span class="faq-mais" aria-hidden="true"></span></summary>'
        f'<div class="faq-resp"><p>{e(x["r"])}</p></div></details>' for x in itens)
    return (f'<section class="sec" id="perguntas"><div class="cont cont-estreito">{titulo_secao(selo, titulo)}'
            f'<div class="faq">{det}</div></div></section>')


def sec_cta(titulo='Pronto para parar de improvisar?', texto='A primeira conversa é para entender se a consultoria faz sentido para o seu momento. Sem compromisso, sem roteiro de venda.', msg=None):
    return (f'<section class="cta-final"><div class="cont"><div class="cta-caixa" data-spot>'
            f'<h2 data-linhas>{e(titulo)}</h2><p>{e(texto)}</p>{btn_wa("Falar no WhatsApp agora", msg, evento="cta-final")}'
            f'<p class="cta-nota">{e(D["contato"]["horario"])}</p></div></div></section>')


def sec_simulador():
    objs = [('emagrecer', 'Emagrecer'), ('ganhar massa muscular', 'Ganhar massa'), ('melhorar condicionamento e saúde', 'Condicionamento'), ('voltar a treinar', 'Voltar a treinar')]
    locais = [('na academia', 'Academia'), ('em casa', 'Em casa'), ('na academia do prédio', 'Academia do prédio'), ('fora do Brasil', 'Moro fora do Brasil')]
    planos = [(p['nome'], p['nome'].replace('Plano ', '')) for p in D['planos']] + [('ainda não sei o plano', 'Ainda não sei')]
    def grupo(nome, leg, ops):
        r = ''.join(f'<label class="chip"><input type="radio" name="{nome}" value="{e(v)}"{" checked" if i == 0 else ""}><span>{e(t)}</span></label>' for i, (v, t) in enumerate(ops))
        return f'<fieldset class="sim-grupo"><legend>{e(leg)}</legend><div class="chips" data-pilula>{r}</div></fieldset>'
    return (f'<section class="sec sec-simulador" id="comecar"><div class="cont"><div class="simulador" data-spot>'
            f'{titulo_secao("Comece por aqui", "Monte o seu primeiro contato", "Três toques e a mensagem já chega pronta no WhatsApp da equipe.")}'
            f'<form class="sim-form" data-simulador data-whatsapp="{e(D["contato"]["whatsapp"])}">'
            f'{grupo("objetivo", "1. Qual é o seu objetivo?", objs)}{grupo("local", "2. Onde você treina?", locais)}{grupo("plano", "3. Qual plano chama sua atenção?", planos)}'
            f'<p class="sim-previa" aria-live="polite" data-previa></p>'
            f'<button class="btn btn-pri" type="submit" data-magnet>{ICONE_WA}<span>Enviar no WhatsApp</span></button></form></div></div></section>')


def sec_blog_recentes(qtd=3, excluir=''):
    posts = [p for p in sorted(D['posts'], key=lambda p: p['data'], reverse=True) if p['slug'] != excluir][:qtd]
    if not posts:
        return ''
    return (f'<section class="sec" id="blog"><div class="cont">{titulo_secao("Blog", "Conteúdo para treinar e comer melhor")}'
            f'<div class="posts">{"".join(card_post(p) for p in posts)}</div>'
            f'<p class="sec-mais"><a class="link-seta" href="{u("blog/")}">Ver todos os artigos {SETA}</a></p></div></section>')


def card_post(p):
    return (f'<article class="post-card" data-tema="{e(p["tema"])}"><a href="{u("blog/" + p["slug"] + "/")}">'
            f'<div class="post-foto">{img(p["foto"], "", "(min-width: 900px) 30vw, 90vw")}</div>'
            f'<p class="selo">{e(p["tema"])}</p><h3>{e(p["titulo"])}</h3><p>{e(p["descricao"])}</p>'
            f'<span class="link-seta">Ler artigo {SETA}</span></a></article>')


def migalhas(itens):
    li = ''.join(
        (f'<li><a href="{u(h)}">{e(t)}</a></li>' if h is not None else f'<li aria-current="page">{e(t)}</li>') for t, h in itens)
    return f'<nav class="migalhas" aria-label="Você está em"><ol>{li}</ol></nav>'


# ---------------------------------------------------------------- dados estruturados
def ld_org():
    c = D['contato']
    return {
        '@type': 'ProfessionalService', '@id': ORG_ID, 'name': D['site']['nome'], 'url': DOM,
        'description': D['site']['descricao'], 'image': DOM + 'assets/img/og.jpg', 'logo': DOM + 'assets/img/logo.png',
        'telephone': '+' + c['whatsapp'], 'email': c['email'], 'priceRange': 'R$ 180 a R$ 400 por mês',
        'address': {'@type': 'PostalAddress', 'addressLocality': c['cidade'], 'addressRegion': c['uf'], 'addressCountry': 'BR'},
        'areaServed': [{'@type': 'Country', 'name': p} for p in D['paises']],
        'availableLanguage': 'pt-BR', 'sameAs': [c['instagram'], c['youtube']],
        'founder': {'@id': DOM + 'equipe/#nelson-neto'},
        'contactPoint': {'@type': 'ContactPoint', 'telephone': '+' + c['whatsapp'], 'contactType': 'customer service',
                         'availableLanguage': 'Portuguese', 'hoursAvailable': {'@type': 'OpeningHoursSpecification',
                         'dayOfWeek': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], 'opens': '08:00', 'closes': '18:00'}},
        'employee': [{'@id': DOM + 'equipe/#' + m['id']} for m in D['equipe']],
    }


def ld_servico(nome='Consultoria online de treino e dieta', url=None):
    return {
        '@type': 'Service', '@id': (url or DOM + 'consultoria-online-treino-e-dieta/') + '#servico', 'name': nome,
        'serviceType': 'Consultoria esportiva online', 'provider': {'@id': ORG_ID},
        'areaServed': [{'@type': 'Country', 'name': p} for p in D['paises']],
        'offers': [{'@type': 'Offer', 'name': p['nome'], 'price': f'{p["parcela"]:.2f}', 'priceCurrency': 'BRL',
                    'url': DOM + 'consultoria-online-treino-e-dieta/#planos', 'availability': 'https://schema.org/InStock',
                    'priceSpecification': {'@type': 'UnitPriceSpecification', 'price': f'{p["parcela"]:.2f}', 'priceCurrency': 'BRL',
                                           'unitCode': 'MON', 'billingDuration': p['vezes']}} for p in D['planos']],
    }


def ld_pessoas():
    out = []
    for m in D['equipe']:
        out.append({'@type': 'Person', '@id': DOM + 'equipe/#' + m['id'], 'name': m['nome'], 'jobTitle': m['cargo'],
                    'image': img_abs(m['foto']), 'worksFor': {'@id': ORG_ID}, 'description': m['bio'],
                    'knowsAbout': m['formacao'],
                    'hasCredential': {'@type': 'EducationalOccupationalCredential', 'credentialCategory': 'Registro profissional', 'name': m['registro']}})
    return out


def ld_faq(itens):
    return {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': x['p'], 'acceptedAnswer': {'@type': 'Answer', 'text': x['r']}} for x in itens]}


def ld_migalhas(itens):
    return {'@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': t, **({'item': DOM + h.lstrip('/')} if h is not None else {})} for i, (t, h) in enumerate(itens, 1)]}


# ---------------------------------------------------------------- moldura da página
def menu_html(atual):
    obj = ''.join(f'<li><a href="{u(o["slug"] + "/")}"{" aria-current=page" if atual == o["slug"] else ""}>{e(o["menu"])}</a></li>' for o in D['objetivos'])
    def a(href, txt, chave):
        return f'<li><a href="{u(href)}"{" aria-current=page" if atual == chave else ""}>{txt}</a></li>'
    return (f'<ul class="menu" data-pilula-menu>{a("", "Início", "inicio")}{a("consultoria-online-treino-e-dieta/", "Consultoria", "consultoria")}'
            f'<li class="tem-sub"><button type="button" class="sub-btn" aria-expanded="false">Objetivos</button><ul class="sub">{obj}</ul></li>'
            f'{a("consultoria-online-treino-e-dieta/#planos", "Planos", "planos")}{a("equipe/", "Equipe", "equipe")}{a("blog/", "Blog", "blog")}</ul>')


def pagina(caminho, titulo, descricao, corpo, atual='', ld=None, og_img=None, tipo='website', indexar=True, extra_head=''):
    canon = DOM + caminho
    robots = 'index, follow, max-image-preview:large' if indexar and not DEMO else 'noindex, nofollow'
    grafo = [{'@type': 'WebSite', '@id': DOM + '#site', 'url': DOM, 'name': D['site']['nome'], 'inLanguage': 'pt-BR', 'publisher': {'@id': ORG_ID}}, ld_org()]
    grafo.append({'@type': 'WebPage', '@id': canon + '#pagina', 'url': canon, 'name': titulo, 'description': descricao,
                  'isPartOf': {'@id': DOM + '#site'}, 'inLanguage': 'pt-BR', 'dateModified': HOJE})
    grafo += ld or []
    ldjson = json.dumps({'@context': 'https://schema.org', '@graph': grafo}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    og = og_img or DOM + 'assets/img/og.jpg'
    c = D['contato']
    medicao = ''
    if not DEMO and indexar is not None:
        medicao = (f'<script src="{u("assets/js/medicao.js")}?v={VERSAO}" data-gtm="{e(D["site"]["gtm"])}" data-clarity="{e(D["site"]["clarity"])}" async></script>')
    aviso = ''
    av = D['recursos']['aviso']
    if av.get('ativo') and av.get('texto'):
        txt = f'<a href="{e(av["link"])}">{e(av["texto"])}</a>' if av.get('link') else e(av['texto'])
        aviso = f'<div class="aviso">{txt}</div>'
    flutuante = ''
    if D['recursos'].get('whatsappFlutuante'):
        flutuante = (f'<a class="wa-flutuante" href="{e(wa())}" target="_blank" rel="noopener" data-evento="whatsapp-flutuante" aria-label="Falar no WhatsApp">{ICONE_WA}</a>')
    objs = ''.join(f'<li><a href="{u(o["slug"] + "/")}">{e(o["menu"])}</a></li>' for o in D['objetivos'])
    return f'''<!doctype html>
<html lang="pt-BR" data-pagina="{e(atual)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(titulo)}</title>
<meta name="description" content="{e(descricao)}">
<meta name="robots" content="{robots}">
<link rel="canonical" href="{canon}">
<link rel="alternate" hreflang="pt-BR" href="{canon}">
<meta name="theme-color" content="#0D0D0D">
<meta name="author" content="{e(D['site']['nome'])}">
<meta property="og:type" content="{tipo}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="{e(D['site']['nome'])}">
<meta property="og:title" content="{e(titulo)}">
<meta property="og:description" content="{e(descricao)}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(titulo)}">
<meta name="twitter:description" content="{e(descricao)}">
<meta name="twitter:image" content="{og}">
<link rel="icon" href="{u('assets/img/favicon.png')}" type="image/png">
<link rel="apple-touch-icon" href="{u('assets/img/apple-touch-icon.png')}">
<link rel="manifest" href="{u('site.webmanifest')}">
<link rel="alternate" type="application/rss+xml" title="Blog do {e(D['site']['nome'])}" href="{u('feed.xml')}">
<link rel="preload" href="{u('assets/fonts/posterama-2001-700.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{u('assets/fonts/dm-sans-400.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{u('assets/css/site.css')}?v={VERSAO}">
<script src="{u('assets/js/boot.js')}?v={VERSAO}"></script>
<script src="{u('assets/js/site.js')}?v={VERSAO}" defer></script>
{medicao}
{extra_head}
<script type="application/ld+json">{ldjson}</script>
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<div class="progresso" aria-hidden="true"></div>
{aviso}
<header class="topo" data-topo>
  <div class="cont topo-in">
    <a class="marca" href="{u()}" aria-label="{e(D['site']['nome'])}, página inicial"><img src="{u('assets/img/logo.webp')}" alt="{e(D['site']['nome'])}" width="793" height="392"></a>
    <nav class="nav" id="nav" aria-label="Principal">{menu_html(atual)}</nav>
    {btn_wa('Falar no WhatsApp', cls='btn btn-pri btn-topo', evento='whatsapp-topo')}
    <button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false"><span></span><span></span><b class="sr">Abrir menu</b></button>
  </div>
</header>
<main id="conteudo">
{corpo}
</main>
<footer class="rodape">
  <div class="cont rodape-grade">
    <div class="rodape-marca">
      <img src="{u('assets/img/logo.webp')}" alt="{e(D['site']['nome'])}" width="793" height="392" loading="lazy">
      <p>{e(D['site']['slogan'])}</p>
      <p class="redes"><a href="{e(c['instagram'])}" target="_blank" rel="noopener">Instagram</a> · <a href="{e(c['youtube'])}" target="_blank" rel="noopener">YouTube</a></p>
    </div>
    <div><h2 class="rodape-tit">Contato</h2><ul>
      <li><a href="{e(wa())}" target="_blank" rel="noopener" data-evento="whatsapp-rodape">WhatsApp {e(c['telefone'])}</a></li>
      <li><a href="mailto:{e(c['email'])}">{e(c['email'])}</a></li>
      <li>Atendimento online no Brasil e no exterior</li><li>Base: {e(c['cidade'])}/{e(c['uf'])}</li><li>{e(c['horario'])}</li></ul></div>
    <div><h2 class="rodape-tit">Consultoria</h2><ul>
      <li><a href="{u('consultoria-online-treino-e-dieta/')}">Como funciona</a></li>
      <li><a href="{u('consultoria-online-treino-e-dieta/#planos')}">Planos e valores</a></li>
      <li><a href="{u('equipe/')}">Equipe</a></li><li><a href="{u('blog/')}">Blog</a></li></ul></div>
    <div><h2 class="rodape-tit">Objetivos</h2><ul>{objs}</ul></div>
  </div>
  <div class="cont rodape-fim">
    <p>© {datetime.date.today().year} {e(D['site']['nome'])}. Todos os direitos reservados.</p>
    <p>Os resultados variam conforme o ponto de partida, a consistência e a adesão de cada aluno. Esta consultoria não substitui acompanhamento médico.</p>
  </div>
</footer>
{flutuante}
<div class="lightbox" data-lightbox-caixa hidden><button type="button" class="lb-fechar" aria-label="Fechar">×</button><img alt=""></div>
</body>
</html>
'''


def gravar(caminho, conteudo):
    alvo = SAIDA / caminho
    if caminho.endswith('/') or caminho == '':
        alvo = alvo / 'index.html'
    alvo.parent.mkdir(parents=True, exist_ok=True)
    alvo.write_text(conteudo, encoding='utf-8')


# ---------------------------------------------------------------- páginas
def p_inicio():
    i = D['inicio']
    hero = f'''<section class="hero">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont hero-grade">
    <div class="hero-txt">
      <h1 data-linhas><span class="h1-seo selo">{e(i['selo'])}</span> {e(i['titulo'])} <em>{e(i['destaque'])}</em></h1>
      <p class="lead">{e(i['texto'])}</p>
      <div class="acoes">{btn_wa('Falar no WhatsApp', evento='whatsapp-hero')}<a class="btn btn-sec" href="#como-funciona">Como funciona</a></div>
      <ul class="hero-provas"><li>{CHECK}Planos a partir de R$ {min(p['parcela'] for p in D['planos'])}/mês</li><li>{CHECK}Brasil e exterior</li><li>{CHECK}Nota 5,0 no Google</li></ul>
    </div>
    <figure class="hero-foto">
      {img(i['foto'], 'Nelson Neto, personal trainer e fundador do Nelson Neto Team', '(min-width: 900px) 40vw, 90vw', prioridade=True)}
      <figcaption>{e(i['assinatura'])}</figcaption>
    </figure>
  </div>
</section>'''
    pil = ''.join(f'<article class="pilar" data-spot><h3>{e(p["titulo"])}</h3><p>{e(p["texto"])}</p></article>' for p in D['pilares'])
    corpo = (hero + sec_numeros() + sec_paises() +
             f'<section class="sec sec-manifesto"><div class="cont"><p class="selo">Quem somos</p><h2 class="sr">Sobre o Nelson Neto Team</h2><p class="manifesto" data-acende>{e(i["manifesto"])}</p>'
             f'<div class="pilares">{pil}</div><p class="sec-mais">{btn_wa("Quero falar com a equipe", evento="whatsapp-pilares", cls="btn btn-sec")}</p></div></section>'
             + sec_etapas() + sec_resultados() + sec_equipe() +
             f'<section class="sec"><div class="cont">{titulo_secao("Planos e formato", "Como a consultoria funciona na prática", "O que você precisa saber antes de chamar a gente no WhatsApp.")}{sec_formato()}</div></section>'
             + sec_planos(curto=True) + sec_simulador() + sec_objetivos() + sec_para_quem() + sec_blog_recentes() +
             sec_faq(D['faqInicio'], 'Perguntas que aparecem antes de começar') + sec_cta())
    ld = [ld_servico(), ld_faq(D['faqInicio'])]
    return pagina('', i['seoTitulo'], i['seoDescricao'], corpo, 'inicio', ld)


def p_consultoria():
    cam = 'consultoria-online-treino-e-dieta/'
    mig = [('Início', ''), ('Consultoria online de treino e dieta', None)]
    problemas = [('Plano genérico', 'Planilha pronta e cardápio copiado não conhecem a sua rotina, as suas lesões nem o que você gosta de comer.'),
                 ('Ninguém acompanhando', 'Sem check-in, ninguém percebe quando o resultado trava. Você só descobre meses depois, e desanima.'),
                 ('Treino sem correção', 'Executar errado por meses gasta tempo, trava a evolução e aumenta o risco de lesão.'),
                 ('Dieta impossível de manter', 'Cardápio restritivo dura duas semanas. Depois vem o efeito sanfona e a sensação de que nada funciona.')]
    prob = ''.join(f'<article class="pilar" data-spot><h3>{e(t)}</h3><p>{e(x)}</p></article>' for t, x in problemas)
    comp = D['comparacao']
    tab = ('<div class="tabela-rola"><table class="comparacao"><caption class="sr">Comparação entre consultoria online, planilha ou app pronto e personal presencial</caption><thead><tr><th scope="col">Critério</th>'
           + ''.join(f'<th scope="col">{e(c)}</th>' for c in comp['colunas']) + '</tr></thead><tbody>'
           + ''.join('<tr><th scope="row">' + e(l[0]) + '</th>' + ''.join(f'<td>{e(x)}</td>' for x in l[1:]) + '</tr>' for l in comp['linhas'])
           + '</tbody></table></div>')
    menor = min(p['parcela'] for p in D['planos'])
    corpo = f'''<section class="hero hero-interna">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont hero-grade">
    <div class="hero-txt">{migalhas(mig)}
      <p class="selo">Treino + dieta + acompanhamento</p>
      <h1 data-linhas>Consultoria online de treino e dieta</h1>
      <p class="lead">Treino com personal, dieta com nutricionista e acompanhamento diário no WhatsApp. Um plano montado para a sua rotina e ajustado conforme você evolui, more você no Brasil ou no exterior.</p>
      <ul class="hero-provas"><li>{CHECK}Personal e nutricionista no mesmo plano</li><li>{CHECK}Check-in semanal e correção por vídeo</li><li>{CHECK}Planos a partir de R$ {menor}/mês</li></ul>
      <div class="acoes">{btn_wa('Quero minha consultoria', evento='whatsapp-hero')}<a class="btn btn-sec" href="#planos">Ver planos e valores</a></div>
    </div>
    <figure class="hero-foto">{img('assets/img/fotos/nelson', 'Nelson Neto, personal trainer e fundador do Nelson Neto Team', '(min-width: 900px) 40vw, 90vw', prioridade=True)}<figcaption>Nelson Neto · CREF 043715-G/SC</figcaption></figure>
  </div>
</section>
{sec_numeros()}
<section class="sec"><div class="cont">{titulo_secao('Por que não funcionou até agora', 'O problema nunca foi falta de esforço', 'Você já tentou academia sozinho, planilha da internet e dieta da moda. O corpo não respondeu porque nada daquilo foi feito para você.')}
<div class="pilares quatro">{prob}</div></div></section>
{sec_etapas('Como funciona', 'Do primeiro contato ao resultado', 'A consultoria online do Nelson Neto Team é um acompanhamento a distância com personal trainer e nutricionista.')}
<section class="sec"><div class="cont">{titulo_secao('Entrega', 'O que você recebe e quando', 'O ritmo do acompanhamento é o mesmo em todos os planos.')}{sec_formato()}</div></section>
{sec_resultados('Quem segue o plano, evolui')}
{sec_objetivos()}
{sec_equipe()}
{sec_planos()}
<section class="sec"><div class="cont">{titulo_secao('Comparação', 'Consultoria online, planilha ou personal presencial?')}{tab}</div></section>
{sec_para_quem()}
{sec_faq(D['faqConsultoria'], 'Dúvidas sobre a consultoria online')}
{sec_cta('Seu próximo resultado começa com uma conversa', 'Conte o seu objetivo no WhatsApp. A equipe explica os planos e marca a sua videochamada de avaliação.')}'''
    ld = [ld_servico(), ld_faq(D['faqConsultoria']), ld_migalhas(mig)] + ld_pessoas()
    return pagina(cam, 'Consultoria Online de Treino e Dieta: Preço e Como Funciona', 'Consultoria online com personal e nutricionista: avaliação por vídeo, treino no MFIT, dieta no Dietbox e check-in semanal. Planos de R$ 180 a R$ 400/mês.', corpo, 'consultoria', ld)


def p_objetivo(o):
    cam = o['slug'] + '/'
    mig = [('Início', ''), ('Consultoria', 'consultoria-online-treino-e-dieta/'), (o['menu'], None)]
    ben = ''.join(f'<article class="pilar" data-spot><h3>{e(b["titulo"])}</h3><p>{e(b["texto"])}</p></article>' for b in o['beneficios'])
    msg = D['mensagens']['objetivo'].replace('{objetivo}', o['menu'].lower())
    corpo = f'''<section class="hero hero-interna">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont hero-grade">
    <div class="hero-txt">{migalhas(mig)}
      <p class="selo">{e(o['selo'])}</p>
      <h1 data-linhas>{e(o['titulo'])}</h1>
      <p class="lead">{e(o['intro'])}</p>
      <div class="acoes">{btn_wa('Quero começar', msg, evento='whatsapp-' + o['slug'])}<a class="btn btn-sec" href="#planos">Ver planos</a></div>
    </div>
    <figure class="hero-foto">{img(o['foto'], o['fotoAlt'], '(min-width: 900px) 40vw, 90vw', prioridade=True)}</figure>
  </div>
</section>
<section class="sec sec-manifesto"><div class="cont"><p class="selo">O problema</p><h2 class="sr">Por que o resultado não vem</h2><p class="manifesto" data-acende>{e(o['problema'])}</p></div></section>
<section class="sec"><div class="cont">{titulo_secao('O que muda com a consultoria', 'Como a consultoria resolve isso')}<div class="pilares quatro">{ben}</div></div></section>
{sec_etapas()}
{sec_resultados('Resultados de quem seguiu o plano')}
{sec_planos(curto=True)}
{sec_equipe(link=True)}
{sec_faq(o['faq'], 'Perguntas sobre ' + o['menu'].lower())}
{sec_objetivos(o['slug'])}
{sec_cta(msg=msg)}'''
    ld = [ld_servico(o['titulo'], DOM + cam), ld_faq(o['faq']), ld_migalhas(mig)]
    return pagina(cam, o['seoTitulo'], o['seoDescricao'], corpo, o['slug'], ld, img_abs(o['foto']))


def p_equipe():
    cam = 'equipe/'
    mig = [('Início', ''), ('Equipe', None)]
    blocos = ''
    for m in D['equipe']:
        forma = ''.join(f'<li>{CHECK}{e(x)}</li>' for x in m['formacao'])
        blocos += (f'<article class="perfil" id="{e(m["id"])}"><div class="perfil-foto">{img(m["foto"], m["nome"] + " — " + m["cargo"], "(min-width: 900px) 35vw, 90vw")}</div>'
                   f'<div class="perfil-txt"><p class="selo">{e(m["area"])}{" · opcional" if m["opcional"] else ""}</p><h2>{e(m["nome"])}</h2>'
                   f'<p class="membro-reg">{e(m["registro"])} · {e(m["cargo"])}</p><p class="lead">{e(m["bio"])}</p><ul class="lista-check">{forma}</ul></div></article>')
    corpo = f'''<section class="hero hero-interna hero-curta">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont">{migalhas(mig)}<p class="selo">Quem acompanha você</p><h1 data-linhas>A equipe do Nelson Neto Team</h1>
  <p class="lead">Personal trainer, nutricionista, médico e psicóloga com registro nos seus conselhos, trabalhando no mesmo plano. No Brasil, prescrever dieta é atividade privativa do nutricionista (Lei nº 8.234/1991): por isso treino e dieta são feitos por profissionais diferentes, que conversam entre si.</p></div>
</section>
<section class="sec"><div class="cont perfis">{blocos}</div></section>
{sec_planos(curto=True)}
{sec_cta()}'''
    return pagina(cam, 'Equipe: Personal, Nutricionista, Médico e Psicóloga',
                  'Conheça a equipe: Nelson Neto (CREF 043715-G/SC), Ana Laura (CRN10/8001), Dr. Luciano Gamero (CRM 36.277/PR) e Tami Fagundes (CRP-08/22177).',
                  corpo, 'equipe', ld_pessoas() + [ld_migalhas(mig)])


def p_blog():
    cam = 'blog/'
    mig = [('Início', ''), ('Blog', None)]
    posts = sorted(D['posts'], key=lambda p: p['data'], reverse=True)
    temas = sorted({p['tema'] for p in posts})
    filtros = ('<div class="chips filtros" role="group" aria-label="Filtrar por tema" data-filtro data-pilula>'
               '<button type="button" class="chip" aria-pressed="true" data-tema="">Todos</button>'
               + ''.join(f'<button type="button" class="chip" aria-pressed="false" data-tema="{e(t)}">{e(t)}</button>' for t in temas) + '</div>')
    corpo = f'''<section class="hero hero-interna hero-curta">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont">{migalhas(mig)}<p class="selo">Blog</p><h1 data-linhas>Blog do Nelson Neto Team</h1>
  <p class="lead">Treino, alimentação e consultoria online explicados por quem acompanha alunos todos os dias.</p></div>
</section>
<section class="sec"><div class="cont">{filtros}<div class="posts">{''.join(card_post(p) for p in posts)}</div></div></section>
{sec_cta()}'''
    ld = [{'@type': 'Blog', '@id': DOM + cam + '#blog', 'name': 'Blog do ' + D['site']['nome'], 'url': DOM + cam, 'publisher': {'@id': ORG_ID},
           'blogPost': [{'@id': DOM + 'blog/' + p['slug'] + '/#artigo'} for p in posts]}, ld_migalhas(mig)]
    return pagina(cam, 'Blog de Treino e Dieta | Nelson Neto Team',
                  'Artigos sobre treino, alimentação, emagrecimento, hipertrofia e consultoria online, escritos pela equipe do Nelson Neto Team.', corpo, 'blog', ld)


def p_post(p):
    cam = f'blog/{p["slug"]}/'
    mig = [('Início', ''), ('Blog', 'blog/'), (p['titulo'], None)]
    txt, sumario = markdown(p['conteudo'])
    data_br = datetime.date.fromisoformat(p['data']).strftime('%d/%m/%Y')
    minutos = max(1, round(palavras(txt) / 200))
    sum_html = ''
    if len(sumario) >= 3:
        sum_html = '<nav class="sumario" aria-label="Neste artigo"><p>Neste artigo</p><ol>' + ''.join(f'<li><a href="#{i}">{e(t)}</a></li>' for i, t in sumario) + '</ol></nav>'
    corpo = f'''<article class="artigo">
<header class="hero hero-interna hero-curta">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont cont-estreito">{migalhas(mig)}<p class="selo">{e(p['tema'])}</p><h1 data-linhas>{e(p['titulo'])}</h1>
  <p class="lead">{e(p['descricao'])}</p>
  <p class="artigo-meta">Por {e(p['autor'])} · <time datetime="{p['data']}">{data_br}</time> · {minutos} min de leitura</p></div>
</header>
<div class="cont cont-estreito artigo-corpo">
  <figure class="artigo-capa">{img(p['foto'], '', '(min-width: 900px) 760px, 92vw', prioridade=True)}</figure>
  {sum_html}
  {txt}
  <aside class="artigo-cta" data-spot><h2>Quer um plano feito para você?</h2><p>Treino com personal, dieta com nutricionista e acompanhamento toda semana, a partir de R$ {min(x['parcela'] for x in D['planos'])}/mês.</p>{btn_wa('Falar com a equipe', evento='whatsapp-artigo')}</aside>
</div>
</article>
{sec_blog_recentes(3, p['slug'])}'''
    ld = [{'@type': 'BlogPosting', '@id': DOM + cam + '#artigo', 'headline': p['titulo'], 'description': p['descricao'],
           'datePublished': p['data'], 'dateModified': p.get('atualizado') or p['data'], 'inLanguage': 'pt-BR',
           'image': img_abs(p['foto']), 'mainEntityOfPage': DOM + cam, 'wordCount': palavras(txt),
           'author': {'@type': 'Organization' if 'Equipe' in p['autor'] else 'Person', 'name': p['autor'], 'url': DOM + 'equipe/'},
           'publisher': {'@id': ORG_ID}, 'articleSection': p['tema']}, ld_migalhas(mig)]
    extra = f'<meta property="article:published_time" content="{p["data"]}">'
    tit = p['titulo'] + ' | Nelson Neto Team'
    return pagina(cam, tit if len(tit) <= 60 else p['titulo'], p['descricao'], corpo, 'blog', ld, img_abs(p['foto']), 'article', extra_head=extra)


ERROS = {
    '400': ('Pedido inválido', 'O endereço chegou com alguma informação estranha e não conseguimos entender o pedido.'),
    '401': ('Acesso restrito', 'Esta área precisa de identificação para ser aberta.'),
    '403': ('Acesso negado', 'Você não tem permissão para ver esta página.'),
    '404': ('Essa série não existe', 'A página que você procura não existe ou mudou de lugar. Mas o seu treino continua de onde parou.'),
    '410': ('Página removida', 'Este conteúdo saiu do ar de vez.'),
    '500': ('Deu cãibra no servidor', 'Tivemos um problema do nosso lado ao abrir esta página. Tente de novo em instantes.'),
    '503': ('Pausa entre as séries', 'O site está em manutenção rápida e volta em instantes. O atendimento pelo WhatsApp continua normal.'),
}


def p_erro(cod, titulo, texto):
    links = ''.join(f'<li><a href="{u(h)}">{e(t)}</a></li>' for t, h in [
        ('Consultoria online de treino e dieta', 'consultoria-online-treino-e-dieta/'), ('Planos e valores', 'consultoria-online-treino-e-dieta/#planos'),
        ('Equipe', 'equipe/'), ('Blog', 'blog/')] + [(o['menu'], o['slug'] + '/') for o in D['objetivos']])
    corpo = f'''<section class="erro">
  <div class="hero-fundo" aria-hidden="true"><span class="aurora"></span><span class="grao"></span></div>
  <div class="cont erro-grade">
    <div class="erro-num" aria-hidden="true" data-embaralha="{cod}">{cod}</div>
    <div class="erro-txt">
      <p class="selo">Erro {cod}</p>
      <h1>{e(titulo)}</h1>
      <p class="lead">{e(texto)}</p>
      <div class="acoes"><a class="btn btn-pri" href="{u()}">Voltar ao início</a>{btn_wa('Falar no WhatsApp', cls='btn btn-sec', evento='whatsapp-erro-' + cod)}</div>
      <nav aria-label="Páginas do site"><p class="erro-links-tit">Talvez você esteja procurando:</p><ul class="erro-links">{links}</ul></nav>
    </div>
  </div>
</section>'''
    return pagina(f'{cod}.html', f'{cod} · {titulo} | Nelson Neto Team', texto, corpo, 'erro', [], indexar=False)


# ---------------------------------------------------------------- arquivos de apoio
def sitemap(urls):
    itens = ''.join(f'<url><loc>{DOM}{c}</loc><lastmod>{d}</lastmod></url>' for c, d in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{itens}</urlset>\n'


def feed():
    posts = sorted(D['posts'], key=lambda p: p['data'], reverse=True)
    def rfc(d):
        return datetime.datetime.fromisoformat(d).strftime('%a, %d %b %Y 09:00:00 -0300')
    itens = ''.join(f'<item><title>{e(p["titulo"])}</title><link>{DOM}blog/{p["slug"]}/</link><guid>{DOM}blog/{p["slug"]}/</guid>'
                    f'<pubDate>{rfc(p["data"])}</pubDate><description>{e(p["descricao"])}</description></item>' for p in posts)
    return (f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Blog do {e(D["site"]["nome"])}</title>'
            f'<link>{DOM}blog/</link><description>{e(D["site"]["descricao"])}</description><language>pt-BR</language>{itens}</channel></rss>\n')


def llms():
    c = D['contato']
    linhas = [f'# {D["site"]["nome"]}', '', f'> {D["site"]["descricao"]}', '',
              f'- WhatsApp: +{c["whatsapp"]} · E-mail: {c["email"]} · Base: {c["cidade"]}/{c["uf"]} · Atende todo o Brasil e brasileiros no exterior.',
              '- Planos: ' + '; '.join(f'{p["nome"]}: {p["vezes"]}x de R$ {p["parcela"]}' for p in D['planos']) + '.',
              '- Inclui: ' + ', '.join(D['planosIncluso']) + '.',
              '- Equipe: ' + '; '.join(f'{m["nome"]} ({m["registro"]}), {m["cargo"]}' for m in D['equipe']) + '.', '', '## Páginas', '',
              f'- [Consultoria online de treino e dieta]({DOM}consultoria-online-treino-e-dieta/): como funciona, planos e perguntas',
              f'- [Equipe]({DOM}equipe/)'] + [f'- [{o["titulo"]}]({DOM}{o["slug"]}/)' for o in D['objetivos']] + ['', '## Blog', ''] + \
             [f'- [{p["titulo"]}]({DOM}blog/{p["slug"]}/): {p["descricao"]}' for p in D['posts']]
    return '\n'.join(linhas) + '\n'


def main():
    if SAIDA.exists():
        shutil.rmtree(SAIDA)
    SAIDA.mkdir()
    shutil.copytree(RAIZ / 'assets', SAIDA / 'assets')
    shutil.copytree(RAIZ / 'admin', SAIDA / 'admin')
    gravar('', p_inicio())
    gravar('consultoria-online-treino-e-dieta/', p_consultoria())
    for o in D['objetivos']:
        gravar(o['slug'] + '/', p_objetivo(o))
    gravar('equipe/', p_equipe())
    gravar('blog/', p_blog())
    for p in D['posts']:
        gravar(f'blog/{p["slug"]}/', p_post(p))
    for cod, (t, x) in ERROS.items():
        gravar(f'{cod}.html', p_erro(cod, t, x))
    ult = max([p.get('atualizado') or p['data'] for p in D['posts']] + [HOJE])
    urls = [('', HOJE), ('consultoria-online-treino-e-dieta/', HOJE)] + [(o['slug'] + '/', HOJE) for o in D['objetivos']] + \
           [('equipe/', HOJE), ('blog/', ult)] + [(f'blog/{p["slug"]}/', p.get('atualizado') or p['data']) for p in D['posts']]
    gravar('sitemap.xml', sitemap(urls))
    robots = ('User-agent: *\nDisallow: /\n' if DEMO else
              f'User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: {DOM}sitemap.xml\n')
    gravar('robots.txt', robots)
    gravar('feed.xml', feed())
    gravar('llms.txt', llms())
    gravar('site.webmanifest', json.dumps({'name': D['site']['nome'], 'short_name': 'NN Team', 'start_url': B, 'display': 'standalone',
                                           'background_color': '#0D0D0D', 'theme_color': '#0D0D0D',
                                           'icons': [{'src': B + 'assets/img/favicon.png', 'sizes': '192x192', 'type': 'image/png'}]}, ensure_ascii=False))
    shutil.copy(RAIZ / '.htaccess', SAIDA / '.htaccess')
    if DEMO:
        (SAIDA / '.nojekyll').write_text('')
    n = len(list(SAIDA.rglob('*.html')))
    print(f'{n} páginas geradas em publico/ ({"demonstração " + B if DEMO else "domínio"})')


if __name__ == '__main__':
    main()
