/* Página de links (bio do Instagram). Fundo calmo de partículas verdes, onda no toque, luz e leve inclinação com o mouse,
   e o selo "atendendo agora" calculado no horário de Brasília. Com "reduzir movimento", tudo fica parado. */
(function () {
  'use strict';
  var d = document, html = d.documentElement;
  var calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mouse = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var links = Array.prototype.slice.call(d.querySelectorAll('.link'));

  /* ---------- atendendo agora? (seg. a sex., 8h às 18h, Brasília) ---------- */
  var st = d.querySelector('[data-status-txt]'), ponto = d.querySelector('.bio-status .ponto');
  try {
    var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(new Date());
    var dia = '', hora = 0;
    p.forEach(function (x) { if (x.type === 'weekday') dia = x.value; if (x.type === 'hour') hora = +x.value; });
    var util = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(dia) >= 0;
    if (util && hora >= 8 && hora < 18) st.textContent = 'Equipe atendendo agora · resposta rápida';
    else { st.textContent = 'Mande sua mensagem: respondemos ' + (util && hora < 8 ? 'a partir das 8h' : 'no próximo dia útil, a partir das 8h'); ponto.classList.add('off'); }
  } catch (e) {}

  /* ---------- medição dos cliques ---------- */
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-evento]');
    if (a) { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'clique_' + a.dataset.evento, pagina: location.pathname }); }
  });

  if (calmo) return;
  html.classList.add('motion');

  /* ---------- toque: onda que nasce no ponto pressionado ---------- */
  links.forEach(function (a) {
    a.addEventListener('pointerdown', function (e) {
      var r = a.getBoundingClientRect(), s = d.createElement('span'), t = Math.max(r.width, r.height) * 2;
      s.className = 'ripple'; s.style.width = s.style.height = t + 'px';
      s.style.left = (e.clientX - r.left - t / 2) + 'px'; s.style.top = (e.clientY - r.top - t / 2) + 'px';
      a.appendChild(s); s.addEventListener('animationend', function () { s.remove(); });
    });
  });

  /* ---------- mouse: luz que segue e leve inclinação ---------- */
  if (mouse) links.forEach(function (a) {
    a.addEventListener('pointermove', function (e) {
      var r = a.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      a.style.setProperty('--mx', (x * 100) + '%'); a.style.setProperty('--my', (y * 100) + '%');
      a.style.transform = 'perspective(700px) rotateX(' + ((.5 - y) * 3).toFixed(2) + 'deg) rotateY(' + ((x - .5) * 4).toFixed(2) + 'deg) translateY(-2px)';
    });
    a.addEventListener('pointerleave', function () { a.style.transform = ''; });
  });

  /* ---------- fundo: partículas verdes subindo devagar, como poeira de giz na luz ---------- */
  var cv = d.querySelector('canvas.fundo'), ctx = cv && cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  var W = 0, H = 0, pts = [], raf = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);
  function medir() {
    W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var n = Math.round(Math.min(60, W * H / 14000)); pts = [];
    for (var i = 0; i < n; i++) pts.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + .4, v: Math.random() * .25 + .08, f: Math.random() * 6.28, a: Math.random() * .5 + .15 });
  }
  function quadro(t) {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i]; p.y -= p.v; p.x += Math.sin(t / 2400 + p.f) * .15;
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
      ctx.globalAlpha = p.a * (.6 + .4 * Math.sin(t / 900 + p.f));
      ctx.fillStyle = '#7DBBA9'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1; raf = requestAnimationFrame(quadro);
  }
  medir();
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(medir, 150); });
  d.addEventListener('visibilitychange', function () { cancelAnimationFrame(raf); if (!d.hidden) raf = requestAnimationFrame(quadro); });
  raf = requestAnimationFrame(quadro);
})();
