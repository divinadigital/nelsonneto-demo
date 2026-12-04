/* Roda antes da pintura: liga as animações só quando há JavaScript e a pessoa não pediu "reduzir movimento". */
(function () {
  var d = document.documentElement;
  if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) d.classList.add('js-anima');
  // segurança: se o site.js falhar, nada fica escondido
  setTimeout(function () { if (!d.classList.contains('js-pronto')) d.classList.remove('js-anima'); }, 2500);
})();
