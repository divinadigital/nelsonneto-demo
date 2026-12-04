/* Roda antes da pintura: liga as animações só quando há JavaScript e a pessoa não pediu "reduzir movimento".
   Também decide se a abertura com a logo roda (1 vez por visita, nunca para robôs de busca). */
(function () {
  var d = document.documentElement;
  var calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calmo) d.classList.add('js-anima');
  var robo = navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|pagespeed|headless|preview/i.test(navigator.userAgent);
  var viu = false;
  try { viu = sessionStorage.getItem('nn_abertura') === '1'; sessionStorage.setItem('nn_abertura', '1'); } catch (e) { viu = true; }
  if (!calmo && !robo && !viu && !/[?&]sem-abertura/.test(location.search) && d.getAttribute('data-pagina') !== 'erro') d.classList.add('abre');
  // segurança: se algo falhar, nada fica escondido nem coberto
  setTimeout(function () { if (!d.classList.contains('js-pronto')) d.classList.remove('js-anima'); }, 2500);
  setTimeout(function () { d.classList.remove('abre'); }, 6000);
})();
