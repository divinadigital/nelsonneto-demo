/* Google Tag Manager e Microsoft Clarity (os mesmos do site antigo). Os códigos vêm do painel (dados/site.json).
   Carrega depois que a página fica pronta para não atrasar a primeira pintura. */
(function () {
  var s = document.currentScript, gtm = s && s.dataset.gtm, clarity = s && s.dataset.clarity;
  function carregar() {
    if (gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm);
      document.head.appendChild(g);
    }
    if (clarity) {
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      var c = document.createElement('script'); c.async = true; c.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(clarity);
      document.head.appendChild(c);
    }
  }
  if (document.readyState === 'complete') carregar(); else addEventListener('load', carregar);
})();
