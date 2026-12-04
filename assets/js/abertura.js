/* Nelson Neto Team · abertura com a logo (1 vez por visita).
   A logo se monta peça por peça: linha de luz → anilhas encaixando na barra → traços brancos do N → letras → N verde por último.
   Depois a logo voa suavemente para o lugar dela no topo e a página é revelada por ripas que sobem.
   Peças: tools/abertura.py recorta a logo e gera assets/img/abertura.webp + a lista de posições (data-pecas). */
(function () {
  'use strict';
  var d = document, html = d.documentElement, script = d.currentScript;
  if (!html.classList.contains('abre')) return;
  var dados;
  try { dados = JSON.parse(script.getAttribute('data-pecas')); } catch (e) { html.classList.remove('abre'); return; }
  if (!Element.prototype.animate) { html.classList.remove('abre'); return; }

  var EASE = 'cubic-bezier(.23,1,.32,1)', EASE_IO = 'cubic-bezier(.77,0,.175,1)', W = dados.w, H = dados.h;
  var cena = d.createElement('div'); cena.className = 'abertura'; cena.setAttribute('aria-hidden', 'true');
  var ripas = d.createElement('div'); ripas.className = 'ab-ripas';
  for (var i = 0; i < 7; i++) { var r = d.createElement('i'); ripas.appendChild(r); }
  var luz = d.createElement('div'); luz.className = 'ab-luz';
  var linha = d.createElement('div'); linha.className = 'ab-linha';
  var logo = d.createElement('div'); logo.className = 'ab-logo';
  var brilho = d.createElement('div'); brilho.className = 'ab-brilho';
  var pular = d.createElement('button'); pular.type = 'button'; pular.className = 'ab-pular'; pular.textContent = 'Pular';
  cena.appendChild(ripas); cena.appendChild(luz); cena.appendChild(linha); cena.appendChild(logo); cena.appendChild(pular);

  var src = script.getAttribute('data-atlas'), pecas = [];
  dados.p.forEach(function (p) {
    var k = p[0], x = p[1], y = p[2], w = p[3], h = p[4], ax = p[5];
    var el = d.createElement('i');
    el.className = 'ab-peca ab-' + k;
    el.style.cssText = 'left:' + (x / W * 100) + '%;top:' + (y / H * 100) + '%;width:' + (w / W * 100) + '%;height:' + (h / H * 100) + '%;' +
      'background-image:url(' + src + ');background-size:' + (dados.aw / w * 100) + '% ' + (dados.ah / h * 100) + '%;' +
      'background-position:' + (dados.aw === w ? 0 : ax / (dados.aw - w) * 100) + '% 0';
    logo.appendChild(el);
    pecas.push({ el: el, k: k, cx: (x + w / 2) / W, cy: (y + h / 2) / H });
  });
  logo.appendChild(brilho);

  var terminou = false, saindo = false, anims = [];
  function an(el, kf, op) { var a = el.animate(kf, op); anims.push(a); return a; }

  function fim() {
    if (terminou) return; terminou = true;
    cena.remove();
    html.classList.remove('abre', 'abre-on');
    d.dispatchEvent(new Event('nn:revela'));
  }

  function revelar(rapido) {
    if (saindo) return; saindo = true;
    anims.forEach(function (a) { try { a.finish(); } catch (e) {} });
    html.classList.add('abre-on');
    var alvo = d.querySelector('.marca img'), dur = rapido ? 520 : 900;
    var a = logo.getBoundingClientRect(), b = alvo && alvo.getBoundingClientRect();
    if (b && b.width && b.bottom > 0) {
      var s = b.width / a.width, tx = (b.left + b.width / 2) - (a.left + a.width / 2), ty = (b.top + b.height / 2) - (a.top + a.height / 2);
      logo.animate([{ transform: 'none' }, { transform: 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')' }], { duration: dur, easing: EASE_IO, fill: 'forwards' });
    } else {
      logo.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.9)' }], { duration: dur * .6, easing: EASE, fill: 'forwards' });
    }
    luz.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * .6, fill: 'forwards' });
    pular.remove();
    var n = ripas.children.length, meio = (n - 1) / 2;
    Array.prototype.forEach.call(ripas.children, function (r, i) {
      r.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-101%)' }],
        { duration: dur, delay: (rapido ? 30 : 70) * Math.abs(i - meio) + dur * .15, easing: EASE_IO, fill: 'forwards' });
    });
    var total = dur + (rapido ? 30 : 70) * meio + dur * .15;
    // a logo do topo aparece no instante em que a peça voadora pousa
    setTimeout(function () { if (alvo) alvo.style.opacity = ''; html.classList.add('abre-pousou'); logo.style.opacity = '0'; }, dur);
    setTimeout(fim, total + 40);
  }

  function montar() {
    var t0 = 0;
    // 1. linha de luz que corta a tela
    an(linha, [{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: .55 }, { transform: 'scaleX(1.05)', opacity: 0 }], { duration: 1100, easing: EASE, fill: 'forwards' });
    an(luz, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1600, easing: EASE, fill: 'forwards' });
    // 2. anilhas: entram deslizando pela barra, de dentro para fora
    var placas = pecas.filter(function (p) { return p.k === 'placa'; }).sort(function (a, b) { return Math.abs(a.cx - .5) - Math.abs(b.cx - .5); });
    placas.forEach(function (p, i) {
      var lado = p.cx < .5 ? -1 : 1;
      an(p.el, [{ opacity: 0, transform: 'translateX(' + (-lado * 38) + '%) scaleY(.7)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
        { duration: 760, delay: 280 + i * 150, easing: EASE, fill: 'backwards' });
    });
    // 3. traços brancos do N: desenhados de cima para baixo
    pecas.filter(function (p) { return p.k === 'n'; }).forEach(function (p, i) {
      an(p.el, [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-6%)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }],
        { duration: 820, delay: 760 + i * 120, easing: EASE_IO, fill: 'backwards' });
    });
    // 4. letras: sobem uma a uma, saindo do desfoque
    pecas.filter(function (p) { return p.k === 'letra'; }).forEach(function (p, i) {
      an(p.el, [{ opacity: 0, transform: 'translateY(45%)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
        { duration: 700, delay: 1150 + i * 55, easing: EASE, fill: 'backwards' });
    });
    // 5. por último, o N verde: varre de baixo para cima com brilho e o quadradinho encaixa
    var verdes = pecas.filter(function (p) { return p.k === 'verde'; }).sort(function (a, b) { return b.cx - a.cx; });
    var grande = verdes[verdes.length - 1] || verdes[0];
    verdes.forEach(function (p) {
      if (p === grande) {
        an(p.el, [{ clipPath: 'polygon(0 100%, 0 100%, 0 100%)', filter: 'brightness(2.2) drop-shadow(0 0 0 rgba(125,187,169,0))' },
                  { clipPath: 'polygon(0 -10%, 0 100%, 220% 100%)', filter: 'brightness(1.6) drop-shadow(0 0 18px rgba(125,187,169,.9))', offset: .7 },
                  { clipPath: 'polygon(0 -120%, 0 100%, 320% 100%)', filter: 'brightness(1) drop-shadow(0 0 0 rgba(125,187,169,0))' }],
          { duration: 1100, delay: 2050, easing: EASE, fill: 'backwards' });
      } else {
        an(p.el, [{ opacity: 0, transform: 'translate(40%,-40%) scale(1.3)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 2600, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' });
      }
    });
    // 6. reflexo de luz atravessando a logo
    an(brilho, [{ transform: 'translateX(-120%) skewX(-18deg)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateX(220%) skewX(-18deg)', opacity: 0 }],
      { duration: 900, delay: 2850, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
    setTimeout(function () { revelar(false); }, 3900);
  }

  function comecar() {
    var img = new Image(), ok = false;
    img.onload = function () { if (ok) return; ok = true; montar(); };
    img.onerror = function () { revelar(true); };
    img.src = src;
    setTimeout(function () { if (!ok) { ok = true; revelar(true); } }, 1800);
  }

  function inserir() {
    d.body.appendChild(cena);
    html.classList.add('abre-on');
    var alvo = d.querySelector('.marca img'); if (alvo) alvo.style.opacity = '0';
    cena.addEventListener('click', function () { revelar(true); });
    d.addEventListener('keydown', function k(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { d.removeEventListener('keydown', k); revelar(true); } });
    comecar();
  }
  if (d.body) inserir(); else d.addEventListener('DOMContentLoaded', inserir);
})();
