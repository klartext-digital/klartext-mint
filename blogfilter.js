/* Blog: Beitraege nach Thema filtern (01.12.2026).
   Die Knoepfe erzeugt der Build aus den data-thema der Karten. Der erste
   sichtbare Beitrag wird jeweils die breite Karte, damit das Raster ohne
   Luecke aufgeht. Ohne JavaScript sind einfach alle Beitraege sichtbar. */
(() => {
  const leiste = document.querySelector('.bk-filter');
  const raster = document.querySelector('.bk-raster');
  if (!leiste || !raster) return;
  const karten = [...raster.querySelectorAll('.bk[data-thema]')];
  const knoepfe = [...leiste.querySelectorAll('[data-filter]')];

  const zeigen = (wert) => {
    let erste = true;
    karten.forEach((k) => {
      const an = wert === 'alle' || k.dataset.thema === wert;
      k.hidden = !an;
      k.classList.toggle('bk--breit', an && erste);
      if (an) {
        erste = false;
        // Karten, die durch den Filter nach oben ruecken, sofort zeigen
        // statt auf einen Scroll-Ausloeser zu warten.
        k.style.opacity = '1'; k.style.transform = 'none'; k.style.visibility = 'visible';
      }
    });
    knoepfe.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === wert)));
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };

  leiste.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (b) zeigen(b.dataset.filter);
  });
})();
