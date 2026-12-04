/* Nelson Neto Team · interações do site (JS puro).
   Ideias do React Bits / Transitions.dev refeitas sem biblioteca: título palavra a palavra, contador, luz que segue o mouse,
   botão magnético, pílula deslizante no menu, faixa de arrastar, lightbox que cresce da foto e número embaralhado no erro.
   Movimento segundo Emil Kowalski: ease-out forte, nada surge de scale(0), toque afunda o botão, hover só com mouse. */
(function () {
  'use strict';
  var d = document, html = d.documentElement;
  var anima = html.classList.contains('js-anima');
  var mouse = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function evento(nome) { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'clique_' + nome, pagina: location.pathname }); }

  /* ---------- topo: some ao descer, volta ao subir; barra de progresso ---------- */
  var topo = d.querySelector('[data-topo]'), prog = d.querySelector('.progresso'), wa = d.querySelector('.wa-flutuante');
  var ultimoY = 0, pedido = false;
  function aoRolar() {
    pedido = false;
    var y = scrollY, max = d.documentElement.scrollHeight - innerHeight;
    if (topo) {
      topo.classList.toggle('rolou', y > 10);
      topo.classList.toggle('some', y > 400 && y > ultimoY && !html.classList.contains('menu-aberto'));
    }
    if (prog) prog.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    if (wa) wa.classList.toggle('mostra', y > 500);
    ultimoY = y;
    acender(); linhaEtapas();
  }
  addEventListener('scroll', function () { if (!pedido) { pedido = true; requestAnimationFrame(aoRolar); } }, { passive: true });

  /* ---------- menu ---------- */
  var menuBtn = d.querySelector('.menu-btn');
  if (menuBtn) menuBtn.addEventListener('click', function () {
    var aberto = html.classList.toggle('menu-aberto');
    menuBtn.setAttribute('aria-expanded', String(aberto));
    menuBtn.querySelector('.sr').textContent = aberto ? 'Fechar menu' : 'Abrir menu';
  });
  $$('.sub-btn').forEach(function (b) {
    b.addEventListener('click', function () { var li = b.parentNode, a = li.classList.toggle('aberto'); b.setAttribute('aria-expanded', String(a)); });
  });
  d.addEventListener('click', function (e) {
    $$('.tem-sub.aberto').forEach(function (li) { if (!li.contains(e.target)) { li.classList.remove('aberto'); li.querySelector('.sub-btn').setAttribute('aria-expanded', 'false'); } });
    if (e.target.closest && e.target.closest('.nav a')) { html.classList.remove('menu-aberto'); if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false'); }
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { html.classList.remove('menu-aberto'); $$('.tem-sub.aberto').forEach(function (li) { li.classList.remove('aberto'); }); } });

  // pílula que desliza por baixo dos itens do menu (desktop)
  var menu = d.querySelector('[data-pilula-menu]');
  if (menu && mouse) {
    var pil = d.createElement('span'); pil.className = 'menu-pilula'; menu.appendChild(pil);
    var atual = menu.querySelector('[aria-current="page"]');
    // página de um submenu (ex.: um objetivo): a pílula fica no botão "Objetivos", não no link escondido
    if (atual && atual.closest('.sub')) atual = atual.closest('.tem-sub').querySelector('.sub-btn');
    function poe(alvo) {
      if (!alvo) { pil.style.opacity = '0'; return; }
      var r = alvo.getBoundingClientRect(), m = menu.getBoundingClientRect();
      pil.style.width = r.width + 'px'; pil.style.transform = 'translateX(' + (r.left - m.left) + 'px)'; pil.style.opacity = '1';
    }
    $$(':scope > li > a, :scope > li > .sub-btn', menu).forEach(function (a) { a.addEventListener('mouseenter', function () { poe(a); }); });
    menu.addEventListener('mouseleave', function () { poe(atual); });
    function fixa() { pil.style.transition = 'none'; poe(atual); requestAnimationFrame(function () { pil.style.transition = ''; }); }
    requestAnimationFrame(fixa);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fixa);
    var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(fixa, 120); });
  }

  /* ---------- títulos palavra a palavra + entradas ao rolar ---------- */
  if (anima) {
    $$('[data-linhas]').forEach(function (h) {
      var i = 0;
      (function quebra(no) {
        Array.prototype.slice.call(no.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = d.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (p) {
              if (!p) return;
              if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(p)); return; }
              var lin = d.createElement('span'), s = d.createElement('span');
              lin.className = 'lin'; s.textContent = p; s.style.setProperty('--i', i++); lin.appendChild(s); frag.appendChild(lin);
            });
            no.replaceChild(frag, n);
          } else if (n.nodeType === 1) quebra(n);
        });
      })(h);
      h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    });
    var grupos = '.pilares, .planos, .equipe, .objetivos, .posts, .etapas, .faq, .formato, .duas, .numeros ul, .perfis, .acoes, .hero-provas';
    $$(grupos).forEach(function (g) { Array.prototype.forEach.call(g.children, function (c, i) { c.classList.add('surge'); c.style.setProperty('--i', Math.min(i, 6)); }); });
    $$('.sec-cab .lead, .sec-cab .selo, .simulador, .cta-caixa, .artigo-corpo > p, .artigo-corpo > h2, .artigo-corpo > ul, .tabela-rola').forEach(function (el) { el.classList.add('surge'); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visivel'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    // com a abertura da logo, as entradas só começam quando a página é revelada
    var entrou = false;
    var iniciaEntradas = function () { if (entrou) return; entrou = true; $$('[data-linhas], .surge').forEach(function (el) { io.observe(el); }); };
    if (html.classList.contains('abre')) { d.addEventListener('nn:revela', iniciaEntradas); setTimeout(iniciaEntradas, 6500); }
    else iniciaEntradas();
  }

  /* ---------- manifesto: palavras acendem conforme a rolagem ---------- */
  var acendeEls = $$('[data-acende]');
  acendeEls.forEach(function (p) {
    p.setAttribute('aria-label', p.textContent);
    p.innerHTML = p.textContent.split(/\s+/).map(function (w) { return '<span class="pal" aria-hidden="true">' + w.replace(/[<&>]/g, '') + '</span>'; }).join(' ');
  });
  function acender() {
    acendeEls.forEach(function (p) {
      var r = p.getBoundingClientRect(), pals = p.children;
      var prog = Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (r.height + innerHeight * .35)));
      if (!anima) prog = 1;
      var n = Math.round(prog * pals.length);
      for (var i = 0; i < pals.length; i++) pals[i].classList.toggle('acesa', i < n);
    });
  }

  /* ---------- linha das etapas se preenche ---------- */
  var etapas = $$('[data-linha]');
  function linhaEtapas() {
    etapas.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (innerHeight * .75 - r.top) / r.height));
      el.style.setProperty('--p', anima ? p.toFixed(3) : 1);
    });
  }

  /* ---------- contador ---------- */
  var contIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      contIO.unobserve(e.target);
      var el = e.target, alvo = +el.dataset.conta, t0 = null;
      if (!anima) return;
      function passo(t) {
        if (!t0) t0 = t;
        var k = Math.min(1, (t - t0) / 1400), v = 1 - Math.pow(1 - k, 4);
        el.textContent = Math.round(alvo * v);
        if (k < 1) requestAnimationFrame(passo);
      }
      el.textContent = '0'; requestAnimationFrame(passo);
    });
  }, { threshold: 0.6 });
  $$('[data-conta]').forEach(function (el) { contIO.observe(el); });

  /* ---------- luz que segue o mouse e botão magnético ---------- */
  if (mouse) {
    d.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('[data-spot]');
      if (!c) return;
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
    if (anima) $$('[data-magnet]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        b.style.transform = 'translate(' + (x * .18).toFixed(1) + 'px,' + (y * .3).toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* ---------- faixa de resultados: arrastar com o mouse ---------- */
  $$('[data-arrasta]').forEach(function (f) {
    if (anima && f.hasAttribute('data-orbita')) return;
    var ini = null, moveu = false;
    f.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; ini = { x: e.clientX, s: f.scrollLeft }; moveu = false; });
    addEventListener('pointermove', function (e) {
      if (!ini) return; var dx = e.clientX - ini.x;
      if (Math.abs(dx) > 5) { moveu = true; f.classList.add('arrastando'); }
      f.scrollLeft = ini.s - dx;
    });
    addEventListener('pointerup', function () { if (!ini) return; ini = null; f.classList.remove('arrastando'); });
    f.addEventListener('click', function (e) { if (moveu) { e.preventDefault(); e.stopPropagation(); moveu = false; } }, true);
  });

  /* ---------- resultados em órbita: giram devagar, param com o mouse, giram ao arrastar ---------- */
  if (anima) $$('[data-orbita]').forEach(function (ul) {
    var orig = $$(':scope > li', ul), n0 = orig.length;
    if (n0 < 3) return;
    for (var k = 0; ul.children.length < 8; k++) {
      var c = orig[k % n0].cloneNode(true); c.setAttribute('aria-hidden', 'true');
      var bt = c.querySelector('button'); if (bt) bt.tabIndex = -1;
      ul.appendChild(c);
    }
    var itens = $$(':scope > li', ul), n = itens.length, ang = 0, vel = 0, alvoVel = 0.00011, ultimo = 0, ligado = false, arr = null, moveu = false;
    ul.classList.add('orbita-on');
    function desenha() {
      var rx = ul.clientWidth * (innerWidth < 700 ? .34 : .4);
      itens.forEach(function (li, i) {
        var t = ang + i * 2 * Math.PI / n, z = Math.cos(t), x = Math.sin(t) * rx, p = (z + 1) / 2;
        var s = .58 + .42 * p, y = (1 - z) * -16;
        li.style.transform = 'translate(-50%,-50%) translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
        li.style.opacity = z < -.55 ? Math.max(0, (z + 1) / .45).toFixed(3) : '1';
        li.style.filter = 'brightness(' + (.28 + .72 * Math.pow(p, 1.4)).toFixed(3) + ')';
        li.style.zIndex = Math.round(p * 100);
        li.style.pointerEvents = z > -.1 ? '' : 'none';
      });
    }
    function quadro(t) {
      if (!ligado) return;
      var dt = Math.min(64, t - (ultimo || t)); ultimo = t;
      if (!arr) { vel += (alvoVel - vel) * .04; ang += vel * dt; }
      desenha(); requestAnimationFrame(quadro);
    }
    function liga(v) { if (v === ligado) return; ligado = v; ultimo = 0; if (v) requestAnimationFrame(quadro); }
    new IntersectionObserver(function (es) { liga(es[0].isIntersecting && !d.hidden); }).observe(ul);
    d.addEventListener('visibilitychange', function () { if (d.hidden) liga(false); });
    if (mouse) { ul.addEventListener('pointerenter', function () { alvoVel = 0; }); ul.addEventListener('pointerleave', function () { alvoVel = 0.00011; }); }
    ul.addEventListener('pointerdown', function (e) { arr = { x: e.clientX, a: ang, t: performance.now(), ux: e.clientX }; moveu = false; });
    addEventListener('pointermove', function (e) {
      if (!arr) return; var dx = e.clientX - arr.x;
      if (Math.abs(dx) > 6) moveu = true;
      var agora = performance.now(); vel = (e.clientX - arr.ux) / Math.max(1, agora - arr.t) * .004; arr.t = agora; arr.ux = e.clientX;
      ang = arr.a + dx * .0045; if (!ligado) desenha();
    });
    addEventListener('pointerup', function () { if (!arr) return; arr = null; if (!mouse) alvoVel = 0.00011; });
    ul.addEventListener('click', function (e) { if (moveu) { e.preventDefault(); e.stopPropagation(); moveu = false; } }, true);
    addEventListener('resize', desenha);
    desenha();
  });

  /* ---------- método: o ponto percorre o anel e a etapa ativa acende (troca sozinha) ---------- */
  if (anima) $$('[data-metodo]').forEach(function (m) {
    var lis = $$('.etapa', m), nos = $$('.ciclo-no', m), n = lis.length;
    var giro = m.querySelector('.ciclo-giro'), prog = m.querySelector('.ciclo-prog'), tit = m.querySelector('[data-ciclo-tit]'), num = m.querySelector('[data-ciclo-n]');
    var atual = -1, voltas = 0, DUR = 3500, timer = null, visivel = false, parado = false;
    if (!n || !giro) return;
    m.classList.add('vivo'); m.style.setProperty('--dur', DUR + 'ms');
    function vai(i, auto) {
      if (auto && i < atual) voltas++;
      atual = i;
      giro.style.setProperty('--giro', ((voltas * n + i) * 360 / n) + 'deg');
      prog.style.setProperty('--prog', i ? (i * 100 / n).toFixed(2) : '0.01');
      nos.forEach(function (no, k) { no.classList.toggle('ativo', k === i); no.classList.toggle('feito', k < i); });
      lis.forEach(function (li, k) { li.classList.remove('ativa'); if (k === i) { void li.offsetWidth; li.classList.add('ativa'); } });
      tit.classList.add('troca');
      setTimeout(function () { tit.textContent = lis[i].querySelector('h3').textContent; num.textContent = 'Etapa ' + (i + 1) + ' de ' + n; tit.classList.remove('troca'); }, 220);
      agenda();
    }
    function agenda() { clearTimeout(timer); if (visivel && !parado) timer = setTimeout(function () { vai((atual + 1) % n, true); }, DUR); }
    lis.forEach(function (li, k) {
      li.tabIndex = 0;
      li.addEventListener('click', function () { vai(k); evento('metodo-etapa'); });
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vai(k); } });
    });
    nos.forEach(function (no, k) { no.addEventListener('click', function () { vai(k); }); });
    if (mouse) {
      m.addEventListener('pointerenter', function () { parado = true; m.classList.add('parado'); clearTimeout(timer); });
      m.addEventListener('pointerleave', function () { parado = false; m.classList.remove('parado'); if (atual >= 0) vai(atual); });
    }
    new IntersectionObserver(function (es) {
      visivel = es[0].isIntersecting;
      if (visivel && atual < 0) vai(0); else agenda();
    }, { threshold: .35 }).observe(m);
  });

  /* ---------- avaliações: filtro por assunto, destaque das palavras e "ver mais" ---------- */
  $$('[data-avaliacoes]').forEach(function (box) {
    var sec = box.closest('section'), filtro = sec.querySelector('[data-aval-filtro]'), conta = sec.querySelector('[data-aval-conta]'), mais = sec.querySelector('[data-aval-mais]');
    var cards = $$('.aval', box), LIM = innerWidth < 700 ? 4 : 6, tudo = false, atual = '';
    cards.forEach(function (c) { c._p = c.querySelector('p'); c._t = c._p.textContent; });
    function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function aplica(tema, anim) {
      atual = tema;
      var b = filtro.querySelector('[data-tema="' + tema + '"]'), rx = null;
      if (tema !== '' && b && b.dataset.palavras) { try { rx = new RegExp('(' + b.dataset.palavras + ')', 'gi'); } catch (e) {} }
      var vis = cards.filter(function (c) { return tema === '' || (' ' + c.dataset.temas + ' ').indexOf(' ' + tema + ' ') >= 0; });
      cards.forEach(function (c) { c.hidden = true; });
      vis.forEach(function (c, i) {
        var mostra = tudo || i < LIM; c.hidden = !mostra;
        c._p.innerHTML = rx ? esc(c._t).replace(rx, '<mark>$1</mark>') : esc(c._t);
        if (mostra && anim && anima) { c.classList.remove('entra'); void c.offsetWidth; c.style.animationDelay = Math.min(i, 8) * 45 + 'ms'; c.classList.add('entra'); }
      });
      if (mais) { mais.hidden = tudo || vis.length <= LIM; mais.textContent = 'Ver mais ' + (vis.length - LIM) + ' avaliações'; }
      if (conta) conta.textContent = tema === '' ? 'Mostrando as avaliações mais completas. Escolha um assunto para filtrar.' : vis.length + ' avaliações falam sobre ' + b.firstChild.textContent.trim().toLowerCase() + '.';
    }
    filtro.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tema]'); if (!b) return;
      $$('button', filtro).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      tudo = false; aplica(b.dataset.tema, true); evento('filtro-avaliacoes');
    });
    if (mais) mais.addEventListener('click', function () { tudo = true; aplica(atual, true); });
    aplica(box.dataset.inicial || '', false);
  });

  /* ---------- lightbox que cresce a partir da foto clicada ---------- */
  var lb = d.querySelector('[data-lightbox-caixa]');
  if (lb) {
    var lbImg = lb.querySelector('img'), origem = null;
    function fechar() {
      lb.classList.remove('aberto');
      setTimeout(function () { lb.hidden = true; if (origem) origem.focus(); }, 300);
    }
    d.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-lightbox]');
      if (!b) return;
      origem = b; var r = b.getBoundingClientRect(), mini = b.querySelector('img');
      lbImg.src = b.dataset.lightbox; lbImg.alt = mini ? mini.alt : '';
      lb.hidden = false;
      var cx = r.left + r.width / 2 - innerWidth / 2, cy = r.top + r.height / 2 - innerHeight / 2;
      lbImg.style.transition = 'none'; lbImg.style.transform = 'translate(' + cx + 'px,' + cy + 'px) scale(.45)';
      requestAnimationFrame(function () { requestAnimationFrame(function () { lbImg.style.transition = ''; lbImg.style.transform = ''; lb.classList.add('aberto'); }); });
      lb.querySelector('.lb-fechar').focus();
    });
    lb.addEventListener('click', function (e) { if (e.target !== lbImg) fechar(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) fechar(); });
  }

  /* ---------- perguntas: abre e fecha com altura animada ---------- */
  $$('.faq-item').forEach(function (det) {
    var sum = det.querySelector('summary'), resp = det.querySelector('.faq-resp');
    sum.addEventListener('click', function (e) {
      if (!anima || !resp.animate) return;
      e.preventDefault();
      if (det.open) {
        var a = resp.animate([{ height: resp.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' });
        det.classList.add('fechando');
        a.onfinish = function () { det.open = false; det.classList.remove('fechando'); };
      } else {
        det.open = true;
        var h = resp.offsetHeight;
        resp.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.23,1,.32,1)' });
      }
    });
  });

  /* ---------- simulador: monta a mensagem do WhatsApp ---------- */
  $$('[data-simulador]').forEach(function (f) {
    var previa = f.querySelector('[data-previa]');
    function msg() {
      var v = function (n) { var x = f.querySelector('input[name="' + n + '"]:checked'); return x ? x.value : ''; };
      var local = v('local'), plano = v('plano');
      var onde = local === 'fora do Brasil' ? 'Moro fora do Brasil' : 'Treino ' + local;
      return 'Olá! Vim pelo site. Meu objetivo é ' + v('objetivo') + '. ' + onde + ' e ' + (plano === 'ainda não sei o plano' ? 'ainda não sei qual plano escolher' : 'tenho interesse no ' + plano) + '. Pode me explicar como funciona?';
    }
    function atualiza() { previa.textContent = msg(); }
    f.addEventListener('change', atualiza); atualiza();
    f.addEventListener('submit', function (e) {
      e.preventDefault(); evento('simulador');
      window.open('https://wa.me/' + f.dataset.whatsapp + '?text=' + encodeURIComponent(msg()), '_blank', 'noopener');
    });
  });

  /* ---------- blog: filtro por tema ---------- */
  $$('[data-filtro]').forEach(function (g) {
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tema]'); if (!b) return;
      $$('button', g).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var t = b.dataset.tema;
      $$('.post-card').forEach(function (c) { c.hidden = !!t && c.dataset.tema !== t; });
    });
  });

  /* ---------- erro: número que se embaralha e assenta ---------- */
  $$('[data-embaralha]').forEach(function (el) {
    if (!anima) return;
    var final = el.dataset.embaralha, n = 0;
    var t = setInterval(function () {
      n++;
      el.textContent = final.split('').map(function (c, i) { return n > 8 + i * 5 ? c : String(Math.floor(Math.random() * 10)); }).join('');
      if (n > 8 + final.length * 5) clearInterval(t);
    }, 45);
  });

  /* ---------- medição dos cliques (Google Tag Manager) ---------- */
  d.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-evento]'); if (a) evento(a.dataset.evento); });

  html.classList.add('js-pronto');
  aoRolar();
})();
