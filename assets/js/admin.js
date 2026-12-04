/* Painel do site do Nelson Neto Team.
   Dois modos: "local" (server.py grava dados/site.json e gera as páginas na hora) e "github" (grava dados/site.json no
   repositório pela API com a chave da pessoa; o GitHub Actions gera as páginas e publica em 1 a 2 minutos). */
(function () {
  'use strict';
  if (window.top !== window.self) { document.documentElement.hidden = true; return; }

  var d = document;
  function $(id) { return d.getElementById(id); }
  function el(tag, attrs, html) { var e = d.createElement(tag); if (attrs) for (var k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html) e.innerHTML = html; return e; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pega(o, c) { return c.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o); }
  function poe(o, c, v) { var ks = c.split('.'), u = ks.pop(); ks.forEach(function (k) { if (o[k] == null || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); o[u] = v; }
  function slug(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70); }
  function fotoUrl(v) { if (!v) return ''; if (/^data:/.test(v)) return v; return '../' + v + (/\.(webp|jpe?g|png|svg)$/.test(v) ? '' : '-480.webp'); }

  var store = {
    get: function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v, fica) { try { (fica ? localStorage : sessionStorage).setItem(k, v); } catch (e) {} },
    del: function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) {} }
  };

  var modo = '', token = '', repo = '', sha = '', original = null, dados = null, sujo = false, secaoAtual = 'seo';
  var FOTOS = ['nelson-recorte', 'nelson-hero', 'nelson', 'ana-laura', 'luciano-gamero', 'tami-fagundes', 'plano-alimentar', 'treino-academia', 'resultado-1', 'resultado-2', 'resultado-3', 'resultado-4', 'resultado-5']
    .map(function (n) { return 'assets/img/fotos/' + n; });
  var BLOCOS_FAQ = { a: 'p', b: 'r', dica: 'Pergunta na primeira linha, resposta nas linhas de baixo. Deixe uma linha em branco entre uma pergunta e outra.' };
  var BLOCOS_TT = { a: 'titulo', b: 'texto', dica: 'Título na primeira linha, texto nas linhas de baixo. Uma linha em branco entre um item e outro.' };
  var SEO_T = { max: 60, min: 30 }, SEO_D = { max: 160, min: 70 };

  /* ---------- o que cada seção edita ---------- */
  var SECOES = [
    { id: 'seo', titulo: 'Conferência de SEO', desc: 'Como cada página aparece no Google. Títulos com 30 a 60 letras e descrições com 70 a 160 letras funcionam melhor.', especial: 'seo' },
    { id: 'contato', titulo: 'Contato', desc: 'Aparecem no topo, no rodapé, nos botões e nos dados que o Google lê.', campos: [
      { k: 'contato.whatsapp', r: 'WhatsApp (só números: 55 + DDD + número)', t: 'tel', meio: true, valida: function (v) { return /^55\d{10,11}$/.test(v) ? '' : 'Use 55 + DDD + número, só dígitos.'; } },
      { k: 'contato.telefone', r: 'Telefone como aparece no site', meio: true },
      { k: 'contato.email', r: 'E-mail', t: 'email', meio: true },
      { k: 'contato.horario', r: 'Horário de atendimento', meio: true },
      { k: 'contato.cidade', r: 'Cidade', meio: true }, { k: 'contato.uf', r: 'UF', meio: true },
      { k: 'contato.instagram', r: 'Instagram (link)', t: 'url', meio: true }, { k: 'contato.youtube', r: 'YouTube (link)', t: 'url', meio: true },
      { k: 'contato.avaliacoesGoogle', r: 'Link das avaliações no Google (perfil da empresa)', t: 'url' }
    ] },
    { id: 'mensagens', titulo: 'Mensagens do WhatsApp', desc: 'Texto que já vem escrito quando a pessoa toca nos botões.', campos: [
      { k: 'mensagens.padrao', r: 'Botões gerais', t: 'area' },
      { k: 'mensagens.plano', r: 'Botões "Quero este plano" ({plano} vira o nome do plano)', t: 'area' },
      { k: 'mensagens.objetivo', r: 'Páginas de objetivo ({objetivo} vira o objetivo)', t: 'area' }
    ] },
    { id: 'inicio', titulo: 'Página inicial', desc: 'Primeira tela e textos da página inicial.', campos: [
      { k: 'inicio.seoTitulo', r: 'Título no Google', seo: SEO_T }, { k: 'inicio.seoDescricao', r: 'Descrição no Google', t: 'area', seo: SEO_D },
      { k: 'inicio.selo', r: 'Texto pequeno acima do título' },
      { k: 'inicio.titulo', r: 'Título (primeira parte)', meio: true }, { k: 'inicio.destaque', r: 'Título em verde', meio: true },
      { k: 'inicio.texto', r: 'Texto de apresentação', t: 'area' },
      { k: 'inicio.manifesto', r: 'Frase grande que acende ao rolar', t: 'area' },
      { k: 'inicio.foto', r: 'Foto do topo', t: 'foto' }, { k: 'inicio.assinatura', r: 'Legenda da foto' }
    ] },
    { id: 'numeros', titulo: 'Números', desc: 'Faixa de números (contam ao aparecer na tela).', lista: 'numeros', nomeItem: 'número', resumo: 'rotulo',
      novo: { valor: 0, prefixo: '', sufixo: '', rotulo: 'Novo número' }, item: [
        { k: 'valor', r: 'Número', t: 'numero', meio: true }, { k: 'rotulo', r: 'Texto abaixo', meio: true },
        { k: 'prefixo', r: 'Antes do número (ex.: +)', meio: true }, { k: 'sufixo', r: 'Depois do número (ex.: ,0)', meio: true }] },
    { id: 'conteudos', titulo: 'Como funciona', desc: 'Pilares, etapas do método e formato do atendimento.', campos: [
      { k: 'pilares', r: 'Pilares (Treino, Dieta, Acompanhamento)', t: 'blocos', bl: BLOCOS_TT },
      { k: 'etapas', r: 'Etapas do método', t: 'blocos', bl: BLOCOS_TT },
      { k: 'ritmo', r: 'Ritmo do acompanhamento (faixa abaixo do método)', t: 'blocos', bl: { a: 'quando', b: 'texto', dica: 'Quando na primeira linha (ex.: Toda semana), o que acontece na de baixo.' } },
      { k: 'formato', r: 'Formato do atendimento', t: 'blocos', bl: { a: 'rotulo', b: 'valor', dica: 'Nome na primeira linha (ex.: Check-in), valor na de baixo. Uma linha em branco entre um e outro.' } },
      { k: 'paises', r: 'Países com alunos (faixa que corre)', t: 'linhas' },
      { k: 'paraQuem.sim', r: '"Funciona quando você" (um por linha)', t: 'linhas' },
      { k: 'paraQuem.nao', r: '"Não é a melhor escolha se" (um por linha)', t: 'linhas' }
    ] },
    { id: 'planos', titulo: 'Planos e preços', desc: 'Valores aparecem nos cartões, nas perguntas e nos dados para o Google. O desconto (%) e a economia em R$ são calculados sozinhos comparando com o plano de 1 parcela. Lembre de conferir as respostas das perguntas que citam preço.', lista: 'planos', nomeItem: 'plano', resumo: 'nome',
      novo: { id: '', nome: 'Novo plano', vezes: 1, parcela: 0, protocolos: '', renovacao: false, desconto: '', destaque: false }, item: [
        { k: 'nome', r: 'Nome', meio: true }, { k: 'protocolos', r: 'Protocolos', meio: true },
        { k: 'vezes', r: 'Número de parcelas', t: 'numero', meio: true }, { k: 'parcela', r: 'Valor por mês (R$)', t: 'numero', meio: true },
        { k: 'renovacao', r: 'Treino e dieta renovados a cada 30 dias', t: 'liga' }, { k: 'destaque', r: 'Destacar como "Melhor valor"', t: 'liga' }],
      depois: [{ k: 'planosIncluso', r: 'Incluso em todos os planos (um por linha)', t: 'linhas' }, { k: 'planosObs', r: 'Observação abaixo dos planos', t: 'area' }] },
    { id: 'equipe', titulo: 'Equipe', desc: 'Profissionais. Aparecem na inicial, na consultoria e na página Equipe.', lista: 'equipe', nomeItem: 'profissional', resumo: 'nome', miniatura: 'foto',
      novo: { id: '', nome: 'Novo profissional', registro: '', cargo: '', area: '', opcional: false, foto: '', formacao: [], bio: '' }, item: [
        { k: 'nome', r: 'Nome', meio: true }, { k: 'registro', r: 'Registro (CREF, CRN, CRM, CRP)', meio: true },
        { k: 'cargo', r: 'Cargo', meio: true }, { k: 'area', r: 'Área (ex.: Nutrição)', meio: true },
        { k: 'opcional', r: 'Atendimento opcional (fora do plano)', t: 'liga' },
        { k: 'bio', r: 'Apresentação (página Equipe)', t: 'area' }, { k: 'formacao', r: 'Formação e especialidades (uma por linha)', t: 'linhas' },
        { k: 'foto', r: 'Foto', t: 'foto' }] },
    { id: 'resultados', titulo: 'Resultados', desc: 'Fotos de antes e depois (sempre com autorização do aluno).', lista: 'resultados', nomeItem: 'foto', resumo: 'alt', miniatura: 'foto',
      novo: { foto: '', alt: 'Antes e depois de aluno da consultoria online do Nelson Neto Team' }, item: [
        { k: 'foto', r: 'Foto', t: 'foto' }, { k: 'alt', r: 'Descrição da foto (para o Google e leitores de tela)' }] },
    { id: 'avaliacoes', titulo: 'Avaliações do Google', desc: 'Copie aqui as avaliações reais do perfil no Google (não invente nem edite o sentido). As primeiras da lista aparecem primeiro no site.', lista: 'avaliacoes.lista', nomeItem: 'avaliação', resumo: 'nome',
      novo: { nome: '', quando: '', texto: '' }, item: [
        { k: 'nome', r: 'Nome como aparece no Google', meio: true }, { k: 'quando', r: 'Quando (ex.: nov. 2026)', meio: true },
        { k: 'texto', r: 'Texto da avaliação', t: 'area' }],
      depois: [{ k: 'avaliacoes.nota', r: 'Nota no Google (ex.: 5,0)', meio: true }, { k: 'avaliacoes.total', r: 'Total de avaliações no Google', t: 'numero', meio: true },
        { k: 'avaliacoes.link', r: 'Link do perfil no Google Maps', t: 'url' },
        { k: 'avaliacoes.temas', r: 'Palavras-chave dos filtros', t: 'blocos', bl: { a: 'nome', b: 'palavras', dica: 'Nome do filtro na primeira linha (ex.: Emagrecimento) e, na de baixo, as palavras que ele procura separadas por | (ex.: emagre|perdi|quilos). Filtros com menos de 2 avaliações não aparecem.' } }] },
    { id: 'objetivos', titulo: 'Páginas de objetivo', desc: 'Emagrecimento, hipertrofia, treino em casa e exterior. Cada uma é uma página própria no Google.', lista: 'objetivos', nomeItem: 'página', resumo: 'menu', miniatura: 'foto',
      novo: { slug: '', menu: 'Nova página', seoTitulo: '', seoDescricao: '', selo: '', titulo: '', intro: '', foto: 'assets/img/fotos/nelson', fotoAlt: '', problema: '', beneficios: [], faq: [] }, item: [
        { k: 'menu', r: 'Nome no menu', meio: true }, { k: 'slug', r: 'Endereço (não mude depois de publicado)', meio: true },
        { k: 'seoTitulo', r: 'Título no Google', seo: SEO_T }, { k: 'seoDescricao', r: 'Descrição no Google', t: 'area', seo: SEO_D },
        { k: 'selo', r: 'Texto pequeno acima do título', meio: true }, { k: 'titulo', r: 'Título da página (H1)', meio: true },
        { k: 'intro', r: 'Texto de abertura', t: 'area' }, { k: 'problema', r: 'O problema (frase grande)', t: 'area' },
        { k: 'beneficios', r: 'Como a consultoria resolve', t: 'blocos', bl: BLOCOS_TT }, { k: 'faq', r: 'Perguntas desta página', t: 'blocos', bl: BLOCOS_FAQ },
        { k: 'foto', r: 'Foto', t: 'foto' }, { k: 'fotoAlt', r: 'Descrição da foto' }] },
    { id: 'faq', titulo: 'Perguntas frequentes', desc: 'Aparecem nas páginas e viram dados estruturados para o Google.', campos: [
      { k: 'faqInicio', r: 'Página inicial', t: 'blocos', bl: BLOCOS_FAQ },
      { k: 'faqConsultoria', r: 'Página da consultoria', t: 'blocos', bl: BLOCOS_FAQ }
    ] },
    { id: 'posts', titulo: 'Blog', desc: 'Artigos. No texto: "## " no começo da linha vira subtítulo, "- " vira item de lista, **negrito** e [texto](endereço) viram link.', lista: 'posts', nomeItem: 'artigo', resumo: 'titulo', miniatura: 'foto',
      novo: { slug: '', titulo: 'Novo artigo', descricao: '', data: new Date().toISOString().slice(0, 10), autor: 'Equipe Nelson Neto Team', tema: '', foto: 'assets/img/fotos/treino-academia', conteudo: '' }, item: [
        { k: 'titulo', r: 'Título (também vai para o Google)', seo: SEO_T }, { k: 'descricao', r: 'Resumo / descrição no Google', t: 'area', seo: SEO_D },
        { k: 'slug', r: 'Endereço (gerado do título)', meio: true }, { k: 'tema', r: 'Tema (vira filtro)', meio: true },
        { k: 'data', r: 'Data (AAAA-MM-DD)', meio: true }, { k: 'autor', r: 'Autor', meio: true },
        { k: 'foto', r: 'Foto de capa', t: 'foto' }, { k: 'conteudo', r: 'Texto do artigo', t: 'area', grande: true }] },
    { id: 'recursos', titulo: 'Avisos e medição', desc: 'Faixa de aviso, botão flutuante e códigos de medição.', campos: [
      { k: 'recursos.aviso.ativo', r: 'Mostrar faixa de aviso no topo de todas as páginas', t: 'liga' },
      { k: 'recursos.aviso.texto', r: 'Texto do aviso', t: 'area' }, { k: 'recursos.aviso.link', r: 'Link do aviso (opcional)', t: 'url' },
      { k: 'recursos.whatsappFlutuante', r: 'Botão flutuante do WhatsApp', t: 'liga' },
      { k: 'site.gtm', r: 'Google Tag Manager (GTM-…)', meio: true }, { k: 'site.clarity', r: 'Microsoft Clarity (código)', meio: true },
      { k: 'site.descricao', r: 'Descrição geral da empresa (dados para o Google)', t: 'area' }
    ] },
    { id: 'erros', titulo: 'Páginas de erro', desc: 'O site tem páginas próprias para 400, 401, 403, 404, 410, 500 e 503 (manutenção).', especial: 'erros' }
  ];

  /* ---------- modos ---------- */
  function api(caminho, opc) {
    opc = opc || {};
    return fetch('https://api.github.com/repos/' + repo + caminho, {
      method: opc.method || 'GET', cache: 'no-store',
      headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: opc.body ? JSON.stringify(opc.body) : undefined
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }
  function b64d(s) { var b = atob(s.replace(/\s/g, '')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); }
  function b64e(str) { var u = new TextEncoder().encode(str), b = ''; for (var i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); }
  function erroTxt(e) {
    if (e.status === 401) return 'Chave inválida ou expirada.';
    if (e.status === 403) return 'A chave não tem permissão de escrita neste repositório.';
    if (e.status === 404) return 'Repositório ou arquivo não encontrado.';
    if (e.status === 409) return 'O arquivo mudou enquanto você editava. Recarregue e tente de novo.';
    return 'Erro: ' + e.message;
  }
  function status(id, txt, tipo) { var s = $(id); s.textContent = txt; if (tipo) s.dataset.s = tipo; else delete s.dataset.s; }

  function entrar(m, cfg) {
    modo = m; original = clone(cfg); dados = clone(cfg);
    $('entrada').hidden = true; $('painel').hidden = false; $('sair').hidden = m === 'local';
    $('modo').textContent = m === 'github' ? 'Publicando em ' + repo : m === 'demo' ? 'Demonstração: nada vai para o site' : 'Salvando neste computador'; $('modo').dataset.m = m; $('modo').hidden = false;
    $('salvar').textContent = m === 'local' ? 'Salvar' : 'Publicar';
    if (m === 'demo') $('sair').hidden = false;
    montarLateral(); abrirSecao(secaoAtual); marcarSujo(false);
  }

  $('op-local').addEventListener('click', function () {
    fetch('../api/dados', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { entrar('local', j); })
      .catch(function () { toast('Servidor local não respondeu', 'Ligue com: python server.py 5550'); });
  });
  /* demonstração: só existe na versão de teste (demo.json é gerado com --demo); não grava nada em lugar nenhum */
  fetch('demo.json', { method: 'HEAD', cache: 'no-store' }).then(function (r) { if (r.ok) { $('op-demo').hidden = false; $('op-demo').classList.add('sugerida'); } }).catch(function () {});
  $('op-demo').addEventListener('click', function () { $('form-github').hidden = true; $('form-demo').hidden = false; $('demo-user').focus(); });
  $('form-demo').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('demo-user').value.trim().toLowerCase() !== 'demo' || $('demo-senha').value !== 'nelson2026') return status('st-demo', 'Usuário ou senha incorretos.', 'ruim');
    status('st-demo', 'Abrindo…', 'ocupado');
    fetch('demo.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { entrar('demo', j); })
      .catch(function () { status('st-demo', 'Não deu para carregar os dados de teste.', 'ruim'); });
  });
  $('op-github').addEventListener('click', function () { $('form-demo').hidden = true; $('form-github').hidden = false; $('token').focus(); });
  $('form-github').addEventListener('submit', function (e) {
    e.preventDefault();
    token = $('token').value.trim(); repo = $('repo').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return status('st-entrar', 'Repositório no formato dono/nome.', 'ruim');
    if (!token || !/^[A-Za-z0-9_]+$/.test(token)) return status('st-entrar', 'Cole a chave de acesso.', 'ruim');
    store.set('nn_token', token, $('lembrar').checked); store.set('nn_repo', repo, true);
    $('token').value = '';
    conectarGithub();
  });
  function conectarGithub() {
    status('st-entrar', 'Verificando…', 'ocupado');
    api('').then(function (r) {
      if (!r.permissions || !r.permissions.push) { var e = new Error('sem escrita'); e.status = 403; throw e; }
      return api('/contents/dados/site.json?ref=main');
    }).then(function (j) { sha = j.sha; entrar('github', JSON.parse(b64d(j.content))); })
      .catch(function (e) { $('form-github').hidden = false; status('st-entrar', erroTxt(e), 'ruim'); store.del('nn_token'); });
  }
  $('sair').addEventListener('click', function () { if (sujo && !confirm('Sair sem salvar as alterações?')) return; store.del('nn_token'); location.reload(); });

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    fetch('../api/estado', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.local) { $('op-local').hidden = false; $('op-local').classList.add('sugerida'); }
    }).catch(function () {});
  }
  repo = store.get('nn_repo') || $('repo').value; $('repo').value = repo;
  token = store.get('nn_token') || '';
  if (token) { $('form-github').hidden = false; conectarGithub(); }

  /* ---------- lateral ---------- */
  function montarLateral() {
    var n = $('lateral'); n.innerHTML = '';
    SECOES.forEach(function (s) {
      var b = el('button', { type: 'button', 'data-id': s.id, text: s.titulo });
      if (s.lista) b.appendChild(el('small', { text: String((pega(dados, s.lista) || []).length) }));
      b.addEventListener('click', function () { abrirSecao(s.id); });
      n.appendChild(b);
    });
  }
  function abrirSecao(id) {
    secaoAtual = id;
    Array.prototype.forEach.call($('lateral').children, function (b) { b.setAttribute('aria-current', String(b.dataset.id === id)); });
    var s = SECOES.filter(function (x) { return x.id === id; })[0];
    var c = $('conteudo'); c.innerHTML = '';
    c.appendChild(el('h1', { text: s.titulo }));
    c.appendChild(el('p', { class: 'sub', text: s.desc }));
    if (s.campos) { var g = el('div', { class: 'cartao grade2' }); s.campos.forEach(function (f) { g.appendChild(campo(f, dados, f.k)); }); c.appendChild(g); }
    if (s.lista) c.appendChild(lista(s));
    if (s.depois) { var g2 = el('div', { class: 'cartao grade2' }); s.depois.forEach(function (f) { g2.appendChild(campo(f, dados, f.k)); }); c.appendChild(g2); }
    if (s.especial === 'erros') c.appendChild(paginaErros());
    if (s.especial === 'seo') c.appendChild(conferenciaSeo());
    window.scrollTo(0, 0);
  }

  /* ---------- campos ---------- */
  function blocosParaTexto(v, bl) { return (v || []).map(function (o) { return (o[bl.a] || '') + '\n' + (o[bl.b] || ''); }).join('\n\n'); }
  function textoParaBlocos(t, bl) {
    return t.split(/\n\s*\n/).map(function (b) { var l = b.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); if (!l.length) return null; var o = {}; o[bl.a] = l[0]; o[bl.b] = l.slice(1).join(' '); return o; }).filter(Boolean);
  }
  function campo(f, alvo, chave) {
    var w = el('div', { class: 'campo' + (f.meio ? '' : ' cheio') });
    var id = 'c-' + Math.random().toString(36).slice(2, 9);
    var v = pega(alvo, chave);
    var lab = el('label', { for: id, text: f.r });
    var inp, erro = el('p', { class: 'erro' });
    if (f.t === 'liga') {
      w.className = 'campo cheio liga';
      inp = el('input', { type: 'checkbox', id: id }); inp.checked = !!v;
      inp.addEventListener('change', function () { poe(alvo, chave, inp.checked); marcarSujo(true); });
      var sw = el('span', { class: 'chave' }); sw.appendChild(inp); sw.appendChild(el('i'));
      w.appendChild(lab); w.appendChild(sw); return w;
    }
    if (f.t === 'area' || f.t === 'linhas' || f.t === 'blocos') {
      inp = el('textarea', { id: id, rows: f.grande ? 22 : f.t === 'blocos' ? 12 : f.t === 'linhas' ? 5 : 3 });
      inp.value = f.t === 'linhas' ? (v || []).join('\n') : f.t === 'blocos' ? blocosParaTexto(v, f.bl) : (v || '');
      inp.addEventListener('input', function () {
        var val = inp.value;
        if (f.t === 'linhas') val = val.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        if (f.t === 'blocos') val = textoParaBlocos(val, f.bl);
        poe(alvo, chave, val); marcarSujo(true); if (f.aoMudar) f.aoMudar(); if (cont) conta();
      });
    } else {
      inp = el('input', { id: id, type: f.t === 'foto' || f.t === 'numero' ? 'text' : (f.t || 'text'), spellcheck: f.t ? 'false' : 'true' });
      if (f.t === 'numero') inp.setAttribute('inputmode', 'decimal');
      inp.value = v == null ? '' : v;
      inp.addEventListener('input', function () {
        var val = f.t === 'tel' ? inp.value.replace(/\D/g, '') : f.t === 'numero' ? Number(inp.value.replace(',', '.')) || 0 : inp.value.trim();
        poe(alvo, chave, val);
        if (f.valida) { var m = f.valida(pega(alvo, chave)); inp.setAttribute('aria-invalid', String(!!m)); erro.textContent = m; }
        marcarSujo(true); if (f.aoMudar) f.aoMudar(); if (f.t === 'foto') atualizaMini(); if (cont) conta();
      });
    }
    w.appendChild(lab); w.appendChild(inp);
    if (f.bl) w.appendChild(el('p', { class: 'dica', text: f.bl.dica }));
    var cont = null;
    function conta() { var n = inp.value.trim().length; cont.textContent = n + ' letras (ideal ' + f.seo.min + ' a ' + f.seo.max + ')'; cont.dataset.s = n >= f.seo.min && n <= f.seo.max ? 'ok' : 'ruim'; }
    if (f.seo) { cont = el('span', { class: 'contador' }); w.appendChild(cont); conta(); }
    w.appendChild(erro);
    if (f.t === 'foto') {
      var mini = el('img', { class: 'mini', alt: '' });
      var atualizaMini = function () { var x = inp.value.trim(); mini.hidden = !x; if (x) mini.src = fotoUrl(x); };
      atualizaMini();
      var ops = el('div', { class: 'foto-ops' });
      var sel = el('select', { 'aria-label': 'Escolher uma foto do site' });
      sel.appendChild(el('option', { value: '', text: 'Escolher foto do site…' }));
      FOTOS.forEach(function (x) { sel.appendChild(el('option', { value: x, text: x.split('/').pop() })); });
      sel.addEventListener('change', function () { if (!sel.value) return; inp.value = sel.value; inp.dispatchEvent(new Event('input')); sel.value = ''; });
      var up = el('label', { class: 'btn btn-sm' }); up.textContent = 'Enviar foto';
      var file = el('input', { type: 'file', accept: 'image/*', hidden: '' }); up.appendChild(file);
      file.addEventListener('change', function () {
        if (!file.files[0]) return;
        up.classList.add('ocupado');
        enviarFoto(file.files[0]).then(function (x) { inp.value = x; inp.dispatchEvent(new Event('input')); toast('Foto pronta', modo === 'github' ? 'Enviada ao repositório. Publique para usar no site.' : ''); })
          .catch(function (e) { toast('Não deu para enviar a foto', e.message || ''); })
          .then(function () { up.classList.remove('ocupado'); file.value = ''; });
      });
      ops.appendChild(sel); ops.appendChild(up);
      w.appendChild(mini); w.appendChild(ops);
    }
    return w;
  }

  /* reduz a foto no navegador (máx. 1600 px, WebP) antes de enviar */
  function reduzir(arq) {
    return new Promise(function (ok, falha) {
      var img = new Image(), x = URL.createObjectURL(arq);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = d.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(x);
        var dataUrl = c.toDataURL('image/webp', .8);
        if (!/^data:image\/webp/.test(dataUrl)) dataUrl = c.toDataURL('image/jpeg', .85);
        ok(dataUrl);
      };
      img.onerror = function () { falha(new Error('Arquivo de imagem inválido.')); };
      img.src = x;
    });
  }
  function enviarFoto(arq) {
    return reduzir(arq).then(function (dataUrl) {
      var ext = /webp/.test(dataUrl.slice(0, 20)) ? 'webp' : 'jpg';
      var nome = slug(arq.name.replace(/\.[^.]+$/, '')) || 'foto';
      if (modo === 'demo') return dataUrl;
      if (modo === 'local') {
        return fetch('../api/foto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: nome + '.' + ext, dados: dataUrl }) })
          .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro || 'Falha'); return j.caminho; });
      }
      var caminho = 'assets/img/uploads/' + nome + '-' + Date.now().toString(36) + '.' + ext;
      return api('/contents/' + caminho, { method: 'PUT', body: { message: 'Painel: envia foto ' + nome, content: dataUrl.split(',')[1], branch: 'main' } }).then(function () { return caminho; });
    });
  }

  /* ---------- listas ---------- */
  function lista(s) {
    var box = el('div', { class: 'lista' });
    var itens = pega(dados, s.lista); if (!Array.isArray(itens)) { itens = []; poe(dados, s.lista, itens); }
    itens.forEach(function (it, i) {
      var det = el('details', { class: 'item' });
      var sum = el('summary');
      if (s.miniatura && it[s.miniatura]) sum.appendChild(el('img', { src: fotoUrl(it[s.miniatura]), alt: '', class: 'sum-mini' }));
      var tit = el('span', { class: 'sum-tit', text: it[s.resumo] || '(sem título)' }); sum.appendChild(tit);
      var acoes = el('span', { class: 'sum-acoes' });
      [['↑', 'Subir', -1], ['↓', 'Descer', 1]].forEach(function (a) {
        var b = el('button', { type: 'button', class: 'mini-btn', 'aria-label': a[1] + ' ' + s.nomeItem, title: a[1], text: a[0] });
        b.disabled = (a[2] < 0 && i === 0) || (a[2] > 0 && i === itens.length - 1);
        b.addEventListener('click', function (e) { e.preventDefault(); var j = i + a[2]; var t = itens[i]; itens[i] = itens[j]; itens[j] = t; marcarSujo(true); abrirSecao(s.id); });
        acoes.appendChild(b);
      });
      var del = el('button', { type: 'button', class: 'mini-btn perigo', 'aria-label': 'Remover ' + s.nomeItem, title: 'Remover', text: '✕' });
      del.addEventListener('click', function (e) { e.preventDefault(); if (!confirm('Remover "' + (it[s.resumo] || s.nomeItem) + '"?')) return; itens.splice(i, 1); marcarSujo(true); montarLateral(); abrirSecao(s.id); toast('Removido', 'Você ainda pode descartar as alterações.'); });
      acoes.appendChild(del); sum.appendChild(acoes);
      det.appendChild(sum);
      var g = el('div', { class: 'grade2' });
      s.item.forEach(function (f) {
        var ff = Object.assign({}, f);
        if (f.k === s.resumo) ff.aoMudar = function () { tit.textContent = it[s.resumo] || '(sem título)'; if (s.id === 'posts' && !it._slugManual && !it._publicado) { it.slug = slug(it.titulo); var sl = g.querySelector('[data-k="slug"] input'); if (sl) sl.value = it.slug; } };
        if (f.k === 'slug') ff.aoMudar = function () { it._slugManual = true; it.slug = slug(it.slug); };
        var c = campo(ff, it, f.k); c.dataset.k = f.k; g.appendChild(c);
      });
      det.appendChild(g); box.appendChild(det);
    });
    var add = el('button', { type: 'button', class: 'btn add', text: '+ Adicionar ' + s.nomeItem });
    add.addEventListener('click', function () {
      var n = clone(s.novo);
      if (s.id === 'posts') n.slug = 'novo-artigo-' + (itens.length + 1);
      if (s.id === 'objetivos') n.slug = 'nova-pagina-' + (itens.length + 1);
      itens.push(n); marcarSujo(true); montarLateral(); abrirSecao(s.id);
      var ult = $('conteudo').querySelectorAll('details.item'); if (ult.length) { ult[ult.length - 1].open = true; ult[ult.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
    box.appendChild(add);
    // artigos já salvos não mudam de endereço sozinhos (o Google já pode ter guardado o link)
    if (s.id === 'posts') itens.forEach(function (p) { if (original && (original.posts || []).some(function (o) { return o.slug === p.slug; })) p._publicado = true; });
    return box;
  }

  function paginaErros() {
    var w = el('div', { class: 'cartao' });
    var cods = [['400', 'Pedido inválido'], ['401', 'Acesso restrito'], ['403', 'Acesso negado'], ['404', 'Página não encontrada'], ['410', 'Página removida'], ['500', 'Erro no servidor'], ['503', 'Manutenção']];
    var ul = el('ul', { class: 'erros' });
    cods.forEach(function (c) { var li = el('li'); li.appendChild(el('b', { text: c[0] })); li.appendChild(el('span', { text: c[1] })); li.appendChild(el('a', { href: '../erros/' + c[0] + '.html', target: '_blank', rel: 'noopener', text: 'Ver página' })); ul.appendChild(li); });
    w.appendChild(ul);
    w.appendChild(el('p', { class: 'sub' }, 'No GitHub Pages o 404 aparece sozinho em qualquer endereço que não existe. Na Hostinger, o arquivo <code>.htaccess</code> liga todas. Para colocar o site em manutenção na Hostinger, crie um arquivo vazio chamado <code>MANUTENCAO</code> na pasta do site.'));
    return w;
  }

  /* ---------- conferência de SEO ---------- */
  function conferenciaSeo() {
    var w = el('div', { class: 'cartao' });
    var dom = (dados.site && dados.site.dominio || '').replace(/\/$/, '');
    var pags = [['Início', '/', pega(dados, 'inicio.seoTitulo'), pega(dados, 'inicio.seoDescricao')]];
    (dados.objetivos || []).forEach(function (o) { pags.push([o.menu, '/' + o.slug + '/', o.seoTitulo, o.seoDescricao]); });
    (dados.posts || []).forEach(function (p) { var t = p.titulo + ' | Nelson Neto Team'; pags.push(['Blog: ' + p.titulo, '/blog/' + p.slug + '/', t.length <= 60 ? t : p.titulo, p.descricao]); });
    var tab = el('table', { class: 'seo-tab' });
    tab.innerHTML = '<thead><tr><th>Página</th><th>Título</th><th>Descrição</th></tr></thead>';
    var tb = el('tbody');
    function cel(txt, min, max) { var n = (txt || '').length, ok = n >= min && n <= max; var td = el('td'); td.appendChild(el('b', { text: txt || '(vazio)' })); td.appendChild(el('span', { class: ok ? 'ok' : 'ruim', text: n + ' letras' + (ok ? ' ✓' : n > max ? ' · longo demais, o Google corta' : ' · curto demais') })); return td; }
    pags.forEach(function (p) { var tr = el('tr'); var a = el('td'); a.appendChild(el('b', { text: p[0] })); a.appendChild(el('span', { text: p[1] })); tr.appendChild(a); tr.appendChild(cel(p[2], SEO_T.min, SEO_T.max)); tr.appendChild(cel(p[3], SEO_D.min, SEO_D.max)); tb.appendChild(tr); });
    tab.appendChild(tb); w.appendChild(tab);
    var ex = el('div', { class: 'serp' });
    ex.appendChild(el('cite', { text: dom.replace(/^https?:\/\//, '') }));
    ex.appendChild(el('b', { text: pega(dados, 'inicio.seoTitulo') }));
    ex.appendChild(el('span', { text: pega(dados, 'inicio.seoDescricao') }));
    w.appendChild(el('p', { class: 'sub', text: 'Prévia da página inicial no Google:' })); w.appendChild(ex);
    var dicas = el('div', { class: 'cartao' });
    dicas.innerHTML = '<p class="sub"><b>Para subir no Google:</b> publique um artigo novo por mês respondendo uma dúvida real dos alunos; '
      + 'peça avaliações no Google depois de cada resultado; e cadastre o site no <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Google Search Console</a> enviando o endereço <code>' + dom + '/sitemap.xml</code>.</p>';
    var f = d.createDocumentFragment(); f.appendChild(w); f.appendChild(dicas); return f;
  }

  /* ---------- salvar ---------- */
  function limpar(c) {
    c = clone(c);
    (c.posts || []).forEach(function (p) { delete p._slugManual; delete p._publicado; if (!p.slug) p.slug = slug(p.titulo); });
    (c.objetivos || []).forEach(function (o) { if (!o.slug) o.slug = slug(o.menu); if (!o.selo) o.selo = o.menu; if (!o.titulo) o.titulo = o.menu; });
    (c.planos || []).forEach(function (p) { if (!p.id) p.id = slug(p.nome.replace(/^plano\s+/i, '')); });
    (c.equipe || []).forEach(function (m) { if (!m.id) m.id = slug(m.nome); });
    return c;
  }
  function validar(c) {
    if (!/^55\d{10,11}$/.test(String((c.contato || {}).whatsapp || ''))) { abrirSecao('contato'); return 'Confira o WhatsApp em Contato (55 + DDD + número).'; }
    var slugs = {}, dup = '';
    (c.posts || []).forEach(function (p) { if (slugs[p.slug]) dup = p.slug; slugs[p.slug] = 1; if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) dup = 'data inválida em "' + p.titulo + '"'; });
    if (dup) { abrirSecao('posts'); return 'Confira o blog: ' + dup; }
    if (!(c.planos || []).length) { abrirSecao('planos'); return 'Deixe pelo menos um plano.'; }
    return '';
  }
  function marcarSujo(v) { sujo = v; $('rodape-salvar').classList.toggle('mostra', v); status('st-salvar', v ? 'Alterações não salvas' : 'Tudo salvo', v ? 'aviso' : 'ok'); }

  $('desfazer').addEventListener('click', function () {
    if (!confirm('Descartar todas as alterações não salvas?')) return;
    dados = clone(original); montarLateral(); abrirSecao(secaoAtual); marcarSujo(false);
  });
  $('salvar').addEventListener('click', function () {
    var c = limpar(dados), m = validar(c);
    if (m) { status('st-salvar', m, 'ruim'); return; }
    var bt = $('salvar'); bt.disabled = true; status('st-salvar', modo === 'local' ? 'Salvando e gerando as páginas…' : 'Publicando…', 'ocupado');
    var texto = JSON.stringify(c, null, 2) + '\n', p;
    if (modo === 'demo') {
      p = new Promise(function (ok) { setTimeout(function () { ok('Demonstração: tudo certo, mas nada foi publicado. No painel de verdade, o site atualiza em 1 a 2 minutos.'); }, 700); });
    } else if (modo === 'local') {
      p = fetch('../api/dados', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: texto })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro || 'Falha ao salvar'); return 'Salvo. As páginas foram geradas de novo.'; });
    } else {
      p = api('/contents/dados/site.json', { method: 'PUT', body: { message: 'Painel: atualiza o conteúdo do site', content: b64e(texto), sha: sha, branch: 'main' } })
        .then(function (r) { sha = r.content.sha; return 'Publicado! O site atualiza em 1 a 2 minutos.'; });
    }
    p.then(function (msg) { original = clone(c); dados = clone(c); marcarSujo(false); status('st-salvar', msg, 'ok'); $('rodape-salvar').classList.add('mostra'); toast(modo === 'github' ? 'Publicado' : modo === 'demo' ? 'Simulação concluída' : 'Salvo', msg); abrirSecao(secaoAtual); setTimeout(function () { if (!sujo) $('rodape-salvar').classList.remove('mostra'); }, 6000); })
      .catch(function (e) { status('st-salvar', e.status ? erroTxt(e) : (e.message || 'Erro ao salvar'), 'ruim'); })
      .then(function () { bt.disabled = false; });
  });
  addEventListener('beforeunload', function (e) { if (sujo) { e.preventDefault(); e.returnValue = ''; } });
  d.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 's' && !$('painel').hidden) { e.preventDefault(); $('salvar').click(); } });

  function toast(t, txt) {
    var box = $('toasts'), n = el('div', { class: 'toast', role: 'status' });
    n.appendChild(el('b', { text: t })); if (txt) n.appendChild(el('span', { text: txt }));
    box.appendChild(n); while (box.children.length > 3) box.firstChild.remove();
    requestAnimationFrame(function () { requestAnimationFrame(function () { n.classList.add('visivel'); }); });
    setTimeout(function () { n.classList.add('saindo'); setTimeout(function () { n.remove(); }, 250); }, 3600);
  }
})();
