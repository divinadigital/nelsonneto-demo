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
    function poe(alvo) {
      if (!alvo) { pil.style.opacity = '0'; return; }
      var r = alvo.getBoundingClientRect(), m = menu.getBoundingClientRect();
      pil.style.width = r.width + 'px'; pil.style.transform = 'translateX(' + (r.left - m.left) + 'px)'; pil.style.opacity = '1';
    }
    $$(':scope > li > a, :scope > li > .sub-btn', menu).forEach(function (a) { a.addEventListener('mouseenter', function () { poe(a); }); });
    menu.addEventListener('mouseleave', function () { poe(atual); });
    requestAnimationFrame(function () { pil.style.transition = 'none'; poe(atual); requestAnimationFrame(function () { pil.style.transition = ''; }); });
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
    $$('[data-linhas], .surge').forEach(function (el) { io.observe(el); });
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
