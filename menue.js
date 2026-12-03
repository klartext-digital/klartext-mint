/* Handy-Menue: unter 1100 px ist die Hauptnavigation ausgeblendet.
   Dieses Skript baut daraus ein Menue-Symbol und ein Vollbild-Menue.
   Die Links werden aus der vorhandenen Navigation uebernommen, damit
   es auf jeder Seite (auch mit ../-Pfaden) dieselben Ziele sind.
   (Dusan 03.12.2026: "kein Menue vorhanden auf der Handy-Version") */
(function () {
  const pille = document.querySelector('.nav__pille');
  const wege = pille && pille.querySelector('.nav__wege');
  if (!pille || !wege || document.querySelector('.hm')) return;

  const text = (a) => {
    const t = a.querySelector('.mlink__t');
    return (t ? t.textContent : a.textContent).trim();
  };

  /* Knopf */
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'nav__burger';
  knopf.setAttribute('aria-label', 'Menü öffnen');
  knopf.setAttribute('aria-expanded', 'false');
  knopf.setAttribute('aria-controls', 'handymenue');
  knopf.innerHTML = '<span></span><span></span>';
  pille.appendChild(knopf);

  /* Inhalt */
  const menue = document.createElement('div');
  menue.className = 'hm';
  menue.id = 'handymenue';
  menue.setAttribute('role', 'dialog');
  menue.setAttribute('aria-modal', 'true');
  menue.setAttribute('aria-label', 'Menü');
  menue.setAttribute('data-lenis-prevent', '');

  const liste = document.createElement('ul');
  liste.className = 'hm__liste';
  const leistungen = [...document.querySelectorAll('.ndd__liste a')];
  const alleLeistungen = document.querySelector('.ndd__fuss');

  [...wege.children].forEach((el) => {
    const a = el.matches('a') ? el : el.querySelector('a');
    if (!a) return;
    const li = document.createElement('li');
    if (el.classList.contains('ndd') && leistungen.length) {
      const ziel = alleLeistungen ? alleLeistungen.getAttribute('href') : a.getAttribute('href');
      li.innerHTML = `<a class="hm__link" href="${ziel}">${text(a)}<i aria-hidden="true">↗</i></a>`;
      const unter = document.createElement('ol');
      unter.className = 'hm__unter';
      leistungen.forEach((l) => {
        const nr = l.querySelector('.ndd__nr'), nm = l.querySelector('.ndd__name');
        unter.insertAdjacentHTML('beforeend',
          `<li><a href="${l.getAttribute('href')}"><b>${nr ? nr.textContent : ''}</b>${nm ? nm.textContent : l.textContent}</a></li>`);
      });
      li.appendChild(unter);
    } else {
      li.innerHTML = `<a class="hm__link" href="${a.getAttribute('href')}">${text(a)}<i aria-hidden="true">↗</i></a>`;
    }
    liste.appendChild(li);
  });

  const cta = pille.querySelector('.nav__cta');
  const fuss = document.createElement('div');
  fuss.className = 'hm__fuss';
  if (cta) {
    fuss.innerHTML = `<a class="knopf knopf--akzent hm__cta" href="${cta.getAttribute('href')}">Gespräch buchen <i aria-hidden="true">↗</i></a>`;
  }
  const innen = document.createElement('div');
  innen.className = 'hm__innen';
  innen.append(liste, fuss);
  menue.appendChild(innen);
  document.body.appendChild(menue);

  /* Oeffnen / Schliessen */
  const html = document.documentElement;
  let offen = false, vorher = null;
  function setze(an) {
    if (an === offen) return;
    offen = an;
    html.classList.toggle('hm-offen', an);
    knopf.setAttribute('aria-expanded', String(an));
    knopf.setAttribute('aria-label', an ? 'Menü schliessen' : 'Menü öffnen');
    const l = window.__lenis;
    if (an) {
      vorher = document.activeElement;
      if (l && l.stop) l.stop();
      const erstes = menue.querySelector('a');
      setTimeout(() => erstes && erstes.focus({ preventScroll: true }), 60);
    } else {
      if (l && l.start) l.start();
      if (vorher && vorher.focus) vorher.focus({ preventScroll: true });
    }
  }
  knopf.addEventListener('click', () => setze(!offen));
  menue.addEventListener('click', (e) => { if (e.target.closest('a')) setze(false); });
  document.addEventListener('keydown', (e) => {
    if (!offen) return;
    if (e.key === 'Escape') { setze(false); return; }
    if (e.key === 'Tab') {
      const ziele = [knopf, ...menue.querySelectorAll('a')];
      const i = ziele.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); ziele[ziele.length - 1].focus(); }
      else if (!e.shiftKey && i === ziele.length - 1) { e.preventDefault(); ziele[0].focus(); }
    }
  });
  window.matchMedia('(min-width:1101px)').addEventListener('change', (m) => { if (m.matches) setze(false); });
})();
