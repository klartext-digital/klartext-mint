/* Live-Website im Geraete-Rahmen: die Seite wird in Originalbreite
   (z.B. 1440 px) geladen und auf die Bildschirmgroesse verkleinert.
   Nur das jeweils sichtbare Geraet (Mac ab 821 px, sonst Handy) laedt
   die Seite, und erst wenn der Abschnitt in die Naehe kommt. */
(function () {
  document.querySelectorAll('.livebild__geraet').forEach((g) => {
    const url = g.dataset.live;
    const rahmen = [...g.querySelectorAll('.live__rahmen')];
    const passe = () => rahmen.forEach((r) => {
      const b = +r.dataset.breite, h = +r.dataset.hoehe, w = r.parentElement.clientWidth;
      if (!w) return;
      const k = w / b;
      r.style.width = b + 'px'; r.style.height = h + 'px';
      r.style.transform = 'scale(' + k + ')';
      r.parentElement.style.height = Math.round(h * k) + 'px';
    });
    const lade = () => rahmen.forEach((r) => {
      const f = r.querySelector('iframe');
      if (r.parentElement.offsetParent !== null && !f.src) f.src = url;
    });
    passe();
    new ResizeObserver(() => { passe(); if (g.dataset.an) lade(); }).observe(g);
    new IntersectionObserver((e, o) => {
      if (e.some((x) => x.isIntersecting)) { g.dataset.an = '1'; lade(); o.disconnect(); }
    }, { rootMargin: '600px 0px' }).observe(g);
  });
})();
