/* ═══════════════════════════════════════════════════════════════
   KLARTEXT. — Bewegung
   Alle Werte stammen aus den Messungen an rama.framer.media und
   shinta.framer.media (beide VeloxThemes, gleiche Bewegungs-DNA):
     · Scroll   Lenis lerp 0.1 → t50 196 / t90 479 / t98 728 ms
     · HOVER    cubic-bezier(.44, 0, .56, 1)
                Farbe .4s · Fläche .3s · Bild .6s · Bedienung .46s
     · REVEAL   ease-out, opacity 0→1 · Skala 0.9→1 · y 20px→0
                t98 ≈ 610 ms, keine Staffelung innerhalb eines Blocks
     · Morph    Karten driften mit eigenem Faktor UND wachsen
   ═══════════════════════════════════════════════════════════════ */

gsap.registerPlugin(ScrollTrigger);

/* Kubische Bézier als GSAP-Ease (Newton, wie im Browser) */
function bezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a;
  const B = (a, b) => 3 * b - 6 * a;
  const C = (a) => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const s = slope(t, x1, x2);
      if (s === 0) break;
      t -= (calc(t, x1, x2) - x) / s;
    }
    return calc(t, y1, y2);
  };
}
const KURVE = bezier(0.44, 0, 0.56, 1);             // Interaktion
const KURVE_REIN = bezier(0.23, 0.52, 0.42, 0.97);  // Einblendung

const T_FARBE = 0.4, T_FLAECHE = 0.3, T_BILD = 0.6;
const T_REIN = 0.74, WEG_REIN = 20, SKALA_REIN = 0.9;

/* ── Sanftes Scrollen ───────────────────────────────────────── */
const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, syncTouch: false });
/* Nach aussen sichtbar, damit der Diagnose-Schalter ?ohne=lenis das
   weiche Scrollen wirklich anhalten kann statt nur eine Klasse zu
   entfernen. */
window.__lenis = lenis;
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.on('scroll', ScrollTrigger.update);

/* Ankerlinks über Lenis führen, sonst springt es hart */
document.querySelectorAll('a[href^="#"]:not([href="#"])').forEach((a) => {
  a.addEventListener('click', (e) => {
    const ziel = document.querySelector(a.getAttribute('href'));
    if (!ziel) return;
    e.preventDefault();
    lenis.scrollTo(ziel, { offset: -110 });
  });
});

/* ── Angeklickte Zeile unter dem Zeiger festhalten ──────────────
   Im Akkordeon bleibt immer nur eine Zeile offen. Klickt man eine
   Zeile an, während OBERHALB davon noch eine offen ist, schrumpft
   der Bereich darüber — die geklickte Zeile rutscht um die volle
   Panelhöhe nach oben und ihr Inhalt erscheint dort, wo vorher der
   alte war. Das liest sich, als ginge das Panel nach OBEN auf statt
   nach unten.

   Chrome hat dafür eine eingebaute Korrektur (Scroll-Anchoring),
   die hier aber nichts nützt: Lenis schreibt seinen eigenen Scroll-
   wert in jedem Bild zurück und macht die Korrektur sofort wieder
   zunichte. Deshalb halten wir die Zeile selbst fest — und zwar
   ÜBER Lenis, sonst wird auch unsere Korrektur überschrieben. */
function zeileHalten(el, dauerMs) {
  const ziel = el.getBoundingClientRect().top;
  const ende = performance.now() + dauerMs;
  const halten = (jetzt) => {
    const versatz = el.getBoundingClientRect().top - ziel;
    /* Unter einem halben Pixel lohnt die Korrektur nicht — sie würde
       nur unnötig gegen Lenis' eigene Bewegung arbeiten. */
    if (Math.abs(versatz) > 0.5) {
      lenis.scrollTo(lenis.animatedScroll + versatz, { immediate: true });
    }
    if (jetzt < ende) requestAnimationFrame(halten);
  };
  requestAnimationFrame(halten);
}

/* ── Knopf-Punkte einsetzen ─────────────────────────────────────
   Drei Punkte je Knopf, per Skript ergänzt — so bleibt das HTML
   sauber und jeder neue Knopf bekommt die Füllung automatisch. */
(function knopfPunkte() {
  document.querySelectorAll('.knopf').forEach((k) => {
    if (k.querySelector('.knopf__punkt')) return;
    /* Nackten Text erst einpacken. `.knopf > *` hebt nur ELEMENTE über
       die Füllung — ein blosser Textknoten bleibt darunter und wird
       von den Punkten zugedeckt. Genau das hat die Schrift auf zwei
       Knöpfen unsichtbar gemacht (Dropdown-Karte, Leistungen). */
    if ([...k.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      const t = document.createElement('span');
      while (k.firstChild) t.appendChild(k.firstChild);
      k.appendChild(t);
    }
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.className = 'knopf__punkt';
      s.setAttribute('aria-hidden', 'true');
      k.insertBefore(s, k.firstChild);
    }
  });
})();

/* ── Einblendung ────────────────────────────────────────────── */
(function reveals() {
  /* Zusaetzlich zur Bewegung eine Unschaerfe: der Inhalt kommt nicht
     nur von unten, er faehrt auch scharf. Das ist der Grund, warum die
     Einblendung teuer aussieht statt nach Standard.
     Am Ende raeumt clearProps den Filter wieder weg — ein stehender
     filter-Wert legt jedes Element auf eine eigene Zeichenebene und
     kostet dauerhaft Leistung, auch wenn er auf 0 steht. */
  const UNSCHAERFE = 12;
  const rein = (ziele, ausloeser, verzug = 0) => {
    gsap.fromTo(ziele,
      { y: WEG_REIN, scale: SKALA_REIN, opacity: 0, filter: 'blur(' + UNSCHAERFE + 'px)' },
      {
        y: 0, scale: 1, opacity: 1, filter: 'blur(0px)',
        duration: T_REIN, ease: KURVE_REIN, delay: verzug,
        clearProps: 'transform,opacity,filter',
        scrollTrigger: { trigger: ausloeser, start: 'top 92%' },
      });
  };
  /* Titel mit Wort-Effekt (.sk h2, uu-Titel) laufen ueber den eigenen Block unten. */
  document.querySelectorAll('[data-rein]:not(.brush):not(.uu-titel):not(.uu-aussage)').forEach((el) => rein(el, el));
  document.querySelectorAll('[data-rein-zeilen]:not(.sk h2)').forEach((block) => {
    const zeilen = [...block.children];
    zeilen.forEach((z) => (z.style.display = 'block'));
    rein(zeilen, block);            // ein Auslöser, keine Staffel
  });
})();

/* ── Handschrift: steht still ──────────────────────────────────
   23.10.2026, Auftraggeber: "entferne die Bewegungen bei der Schrift gaenzlich".
   Kein Schreib-Reveal, keine Drift, kein Wackeln mehr; die Handschrift
   ist auch von der allgemeinen Einblendung ausgenommen (siehe oben). */

/* ── Leistungs-Dropdown ─────────────────────────────────────────
   Mechanik 1:1 aus der ersten KLARTEXT-Seite. Die drei Punkte, die
   damals das Problem waren und hier bewusst wieder drin sind:
     1. Öffnen NUR über den Auslöser, und erst nach 70 ms Verweilen —
        blosses Vorbeistreifen auf dem Weg zum CTA öffnet nichts.
        Waren 130 ms; zusammen mit der Aufklapp-Dauer fühlte sich das
        mit 268 ms bis zur Sichtbarkeit deutlich zu träge an.
     2. Schliessen mit 180 ms Nachlauf, damit man in Ruhe ins Panel
        fahren kann.
     3. Das Panel hält ein OFFENES Panel am Leben, löst aber nie
        selbst das Öffnen aus — und hat ohne .ist keine Zeigerfläche.
   Dazu: Escape schliesst, Fokus öffnet, Fokus nach draussen schliesst. */
(function dropdown() {
  const wurzel = document.querySelector('.ndd');
  if (!wurzel) return;
  const ausloeser = wurzel.querySelector('.ndd__ausloeser');
  const panel = document.querySelector('.ndd__panel');
  const zeilen = [...document.querySelectorAll('.ndd__liste a')];
  const bilder = [...document.querySelectorAll('.ndd__bild img')];
  const saetze = [...document.querySelectorAll('.ndd__satz')];
  const fuss = document.querySelector('.ndd__fuss');
  const leiste = document.querySelector('.nav');
  if (!panel || !leiste) return;

  let aufTimer = null, zuTimer = null, offen = false;
  const aufAb = () => { if (aufTimer) { clearTimeout(aufTimer); aufTimer = null; } };
  const zuAb = () => { if (zuTimer) { clearTimeout(zuTimer); zuTimer = null; } };

  // Ursprung der Aufklapp-Bewegung auf die Mitte des Auslösers legen:
  // das Panel läuft über die ganze Leiste, soll aber sichtbar AUS DEM
  // WORT kommen. Ohne das hovert man rechts und links geht etwas auf.
  const ursprungSetzen = () => {
    // Bezug ist die PILLE, nicht das Panel: das Panel ist im
    // geschlossenen Zustand auf 0.97 verkleinert, sein Rechteck sitzt
    // dadurch 20 px zu weit innen und der Ursprung wandert mit.
    const bezug = document.querySelector('.nav__pille');
    const a = ausloeser.getBoundingClientRect();
    const p = bezug.getBoundingClientRect();
    panel.style.setProperty('--ndd-x', Math.round(a.left - p.left + a.width / 2) + 'px');

    /* Die Flaeche beginnt UNTER dem Ausloeser und endet buendig mit der
       Leiste. So faehrt der Zeiger von "Leistungen" geradewegs nach
       unten in die Liste, statt erst nach links zu wandern. */
    /* Rechts buendig zur Leiste, nach links so weit wie noetig: Liste
       und Vorschau brauchen rund 1120 Punkte: die Vorschau steht im
       Querformat. Der Ausloeser liegt dabei
       weiterhin ueber der Listenspalte — der Zeiger faehrt also
       geradewegs nach unten hinein, statt erst zur Seite zu wandern. */
    const breite = Math.min(1120, p.width);
    const links = Math.max(p.left, p.right - breite);
    panel.style.setProperty('--ndd-links', Math.round(links) + 'px');
    panel.style.setProperty('--ndd-breite', Math.round(p.right - links) + 'px');
  };

  const setze = (auf) => {
    if (auf === offen) return;
    offen = auf;
    if (auf) ursprungSetzen();
    wurzel.classList.toggle('ist', auf);
    leiste.classList.toggle('auf', auf);
    panel.setAttribute('aria-hidden', String(!auf));
    ausloeser.setAttribute('aria-expanded', String(auf));
    [...zeilen, fuss].forEach((el) => el && el.setAttribute('tabindex', auf ? '0' : '-1'));
  };

  ausloeser.addEventListener('pointerenter', () => {
    zuAb();
    if (offen) return;
    aufAb();
    aufTimer = setTimeout(() => setze(true), 70);    // Verweilzeit
  });
  ausloeser.addEventListener('pointerleave', () => { aufAb(); baldZu(); });
  function baldZu() { zuAb(); zuTimer = setTimeout(() => setze(false), 180); }

  // Das Panel darf nur HALTEN, nie öffnen
  panel.addEventListener('pointerenter', () => { if (offen) zuAb(); });
  panel.addEventListener('pointerleave', () => { if (offen) baldZu(); });

  ausloeser.addEventListener('focus', () => { zuAb(); setze(true); });
  leiste.addEventListener('focusout', (e) => {
    if (!leiste.contains(e.relatedTarget)) setze(false);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && offen) setze(false); });
  addEventListener('resize', () => { if (offen) ursprungSetzen(); });

  // Vorschau folgt der überfahrenen Zeile
  const zeige = (i) => {
    bilder.forEach((b, k) => b.classList.toggle('ist', k === i));
    saetze.forEach((s, k) => s.classList.toggle('ist', k === i));
  };
  zeilen.forEach((z, i) => {
    z.addEventListener('pointerenter', () => zeige(i));
    z.addEventListener('focus', () => zeige(i));
  });

  // Anker im Panel über Lenis führen und dabei schliessen
  [...zeilen, fuss].forEach((el) => el && el.addEventListener('click', () => setze(false)));
  setze(false);
})();


/* ── Leistungs-Akkordeon ────────────────────────────────────────
   Höhe wird animiert (natives details springt), Inhalt fährt leicht
   gestaffelt heraus: Text, dann Schlagworte, dann Bild. Es bleibt
   immer nur eine Zeile offen. */
(function leistungen() {
  /* 13.10.2026, Auftraggeber: "der klapp effekt soll maximal smooth sein wie bei den
     faqs usw" - und: in Safari flackerte es NIE, nur in Chrome.
     Die Fragen (fragen.js) messen keine Hoehe. Sie schalten nur eine
     Klasse um, den Rest macht CSS ueber grid-template-rows. Hier wurde
     dagegen bei jedem Oeffnen scrollHeight/offsetHeight gelesen und
     height gesetzt - Layout-Arbeit mitten in der Animation, und genau
     das bringt Chrome ins Stocken, waehrend Safari es wegsteckt.
     Jetzt dieselbe Mechanik: Klasse umschalten, sonst nichts.
     Die Absichtspruefung von heute Mittag ist damit auch weg - sie war
     nur noetig, weil das Aufklappen teuer war; Auftraggeber empfand sie zu
     Recht als Verzoegerung. */
  const zeilen = [...document.querySelectorAll('#lzliste .lz')];
  if (!zeilen.length) return;

  /* 25.10.2026, Auftraggeber: die geoeffnete Karte muss IMMER ganz sichtbar
     sein, egal wo sie beim Hovern steht.
       oben  (unter der Kopfleiste): die Karte darf nicht unter die Leiste
             rutschen, waehrend die Karte darueber zuklappt; sie wird in
             jedem Bild an der Unterkante der Leiste gehalten.
       unten (am Bildrand): sie darf normal hochrutschen; ragt sie nach
             dem Aufklappen noch unten heraus, scrollt die Seite sanft so
             weit, dass sie ganz zu sehen ist (Kopf nie unter die Leiste).
     Das Scrollen schiebt Inhalt unter den ruhenden Zeiger; Chrome meldet
     das als Zeigerbewegung. Solche Meldungen ohne echte Bewegung werden
     unten ignoriert, sonst sprang die Auswahl auf die Nachbarkarte. */
  const obenKante = () => {
    const nav = document.querySelector('.nav__pille');
    return (nav ? nav.getBoundingClientRect().bottom : 0) + 16;
  };
  let lauf = 0;
  const imBild = (lz) => {
    const id = ++lauf;
    const ende = performance.now() + 460;
    const schritt = (jetzt) => {
      if (id !== lauf) return;
      const oben = obenKante();
      const r = lz.getBoundingClientRect();
      if (r.top < oben - 0.5) lenis.scrollTo(lenis.animatedScroll + (r.top - oben), { immediate: true });
      if (jetzt < ende) { requestAnimationFrame(schritt); return; }
      const r2 = lz.getBoundingClientRect();
      const unten = innerHeight - 16;
      if (r2.bottom > unten + 2) {
        const d = Math.min(r2.bottom - unten, r2.top - oben);
        if (d > 2) lenis.scrollTo(lenis.animatedScroll + d, { duration: 0.55 });
      }
    };
    requestAnimationFrame(schritt);
  };
  const setze = (ziel) => {
    if (ziel) imBild(ziel);
    zeilen.forEach((lz) => {
      const offen = lz === ziel;
      lz.classList.toggle('ist', offen);
      lz.querySelector('.lz__kopf')
        .setAttribute('aria-expanded', offen ? 'true' : 'false');
    });
  };

  zeilen.forEach((lz) => {
    lz.querySelector('.lz__kopf').addEventListener('click', () => {
      setze(lz.classList.contains('ist') ? null : lz);
    });
  });

  /* Aufklappen beim Ueberfahren: die LISTE entscheidet, nicht :hover je
     Zeile - zwischen den Zeilen liegt eine Luecke, dort verloere der
     Balken den Zeiger und klappte zu. Die Zeile unter dem Zeiger gewinnt,
     sonst die naechstgelegene. */
  const liste = document.querySelector('#lzliste');
  if (liste && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const finde = (y) => {
      let ziel = zeilen.find((lz) => {
        const r = lz.getBoundingClientRect();
        return y >= r.top && y <= r.bottom;
      });
      if (!ziel) {
        let kleinster = Infinity;
        zeilen.forEach((lz) => {
          const r = lz.getBoundingClientRect();
          const d = y < r.top ? r.top - y : y - r.bottom;
          if (d < kleinster) { kleinster = d; ziel = lz; }
        });
      }
      return ziel;
    };
    /* 18.10.2026: Gezieltes Zeigen oeffnet sofort, schnelles Durchfahren
       oeffnet nur die Zeile, auf der der Zeiger stehen bleibt (60 ms nach
       der letzten Bewegung). Sonst begannen beim Darueberwischen mehrere
       Zeilen gleichzeitig aufzugehen und die Seite sprang um Hunderte
       Punkte. Gleiche Regel wie bei den Fragen (fragen.js). */
    const SCHNELL = 1.5;   /* px pro ms */
    let zx = 0, zy = 0, zt = 0, tempo = 0, uhr = 0;
    addEventListener('pointermove', (e) => {
      /* Erstes Signal nach einer Ruhepause: das Tempo ist noch
         unbekannt (der Vergleich laege beim letzten Halt). Dann
         entscheidet das naechste Signal, 8 bis 16 ms spaeter. */
      const dt = e.timeStamp - zt;
      tempo = dt > 50 ? Infinity : Math.hypot(e.clientX - zx, e.clientY - zy) / Math.max(1, dt);
      zx = e.clientX; zy = e.clientY; zt = e.timeStamp;
    }, { passive: true, capture: true });
    let wx = -1, wy = -1;
    const waehle = (e) => {
      if (e.pointerType === 'touch') return;
      if (e.type === 'pointermove' && e.clientX === wx && e.clientY === wy) return;
      wx = e.clientX; wy = e.clientY;
      clearTimeout(uhr);
      const ziel = finde(e.clientY);
      if (!ziel || ziel.classList.contains('ist')) return;
      if (tempo < SCHNELL) { setze(ziel); return; }
      uhr = setTimeout(() => {
        const z = finde(zy);
        if (z && !z.classList.contains('ist')) setze(z);
      }, 60);
    };
    liste.addEventListener('pointerenter', waehle, { passive: true });
    liste.addEventListener('pointermove', waehle, { passive: true });
    /* 18.10.2026, Auftraggeber: "dieser Freiraum soll nicht leer bleiben ... es soll
       von einem ins Naechste gehen". Verlaesst der Zeiger die Liste, klappte
       bisher alles zu: die Sektion schrumpfte um rund 440 px und alles
       darunter sprang hoch. Jetzt bleibt die zuletzt gewaehlte Zeile offen,
       bis eine andere uebernimmt. Zuklappen geht weiter per Klick. */
    liste.addEventListener('pointerleave', () => clearTimeout(uhr));
  }
})();

/* ── Vollbreite Bloecke: am Ende einlaufen ──────────────────────
   Leistungen und Team laufen ueber die ganze Breite und ziehen sich
   beim Wegscrollen auf Containermass zusammen. Nur die BREITE aendert
   sich — die Ecken sind durchgehend rund (vorher liefen sie von eckig
   auf rund, das las sich wie ein Fehler).
   Gemacht mit clip-path statt mit width: eine echte Breitenaenderung
   wuerde in jedem Bild den ganzen Inhalt neu umbrechen. clip-path
   veraendert kein Layout — der Text bleibt, wo er ist. */
(function vollbreiteBloecke() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ecke = parseFloat(getComputedStyle(document.documentElement)
    .getPropertyValue('--r-seite')) || 56;

  document.querySelectorAll('[data-zug]').forEach((block) => {
    /* Team: fest auf voller Breite, keine Aenderung beim Scrollen
       (Auftraggeber, 28.10.2026). Nur die runden Ecken bleiben. */
    if (block.closest('.team')) {
      block.style.clipPath = 'inset(0 round ' + ecke + 'px)';
      return;
    }
    /* Seit 26.11.2026 sind die Bloecke schon schmal und rund (zwei
       Breiten). Das Zusammenziehen schnitt dann in die Karten hinein:
       Kante klebte am Inhalt (Dusan 02.12.2026). Nur noch Ecken. */
    if (block.getBoundingClientRect().width < innerWidth - 4) {
      block.style.clipPath = '';
      return;
    }
    const sekt = block.parentElement;
    const stand = { t: 0 };
    const zeichne = () => {
      const breite = block.getBoundingClientRect().width;
      const rand = parseFloat(getComputedStyle(document.documentElement)
        .getPropertyValue('--pad')) || 40;
      /* Derselbe Weg wie --einzug im Stylesheet — dort steht der Text.
         Das Zusammenziehen haelt 40 px davor an, sonst klebte der Text
         am Ende an der runden Kante. Mindestens 24 px, damit auf
         schmalen Bildschirmen ueberhaupt etwas zu sehen ist. */
      /* Die Inhaltsbreite NICHT abtippen — sonst laeuft sie beim
         naechsten Anpassen wieder auseinander. */
      const maxw = parseFloat(getComputedStyle(document.documentElement)
        .getPropertyValue('--maxw')) || 1520;
      const einzug = Math.max(24, Math.max(rand, (breite - maxw) / 2) - 40);
      block.style.clipPath = 'inset(0 ' + (einzug * stand.t).toFixed(1) +
        'px round ' + ecke + 'px)';
    };
    zeichne();
    gsap.to(stand, {
      t: 1, ease: 'none', onUpdate: zeichne,
      scrollTrigger: { trigger: sekt, start: 'bottom bottom',
        end: 'bottom top+=25%', scrub: 0.5 },
    });
    addEventListener('resize', zeichne);
  });
})();

/* ── Video-Referenzen ───────────────────────────────────────────
   Muster aus der ersten KLARTEXT-Seite: Vollbild-Video, Zitat in
   Guillemets, Chip-Leiste zum Umschalten. Das Video startet erst im
   Sichtbereich und läuft stumm — nie Ton, nie ausserhalb dekodieren. */
(function videoReferenzen() {
  const DATEN = [
    /* Leer bis die echten Referenzvideos fertig sind (21.11.2026).
       Eintraege: { zitat, rolle, firma, film } */
  ];
  const film = document.getElementById('vrefVideo');
  const zitat = document.getElementById('vrefZitat');
  const rolle = document.getElementById('vrefRolle');
  const firma = document.getElementById('vrefFirma');
  const chips = [...document.querySelectorAll('#vrefChips button')];
  if (!film || !chips.length || !DATEN.length) return;

  const sanft = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ist = -1;

  const setze = (i) => {
    if (i === ist) return;
    ist = i;
    const d = DATEN[i];
    chips.forEach((c, k) => c.classList.toggle('ist', k === i));
    gsap.to([zitat, '.vref__wer'], {
      opacity: 0, y: 12, duration: T_FLAECHE, ease: KURVE,
      onComplete: () => {
        zitat.textContent = '«' + d.zitat + '»';
        rolle.textContent = d.rolle; firma.textContent = d.firma;
        gsap.to([zitat, '.vref__wer'], { opacity: 1, y: 0, duration: T_FARBE, ease: KURVE });
      },
    });
    gsap.to(film, {
      opacity: 0, duration: T_FLAECHE, ease: KURVE,
      onComplete: () => {
        film.poster = d.film + '-poster.jpg';
        film.src = d.film + '.mp4';
        if (!sanft) film.play().catch(() => {});
        gsap.to(film, { opacity: 1, duration: T_BILD, ease: KURVE });
      },
    });
  };
  chips.forEach((c, i) => c.addEventListener('click', () => setze(i)));

  // erst im Sichtbereich laden und starten
  ScrollTrigger.create({
    trigger: '.vref', start: 'top 90%', once: true,
    onEnter: () => { film.preload = 'auto'; if (!sanft) film.play().catch(() => {}); },
  });
  setze(0);
})();

/* ── Fall-Studien: Inhalt wechselt beim Scrollen ────────────── */
(function faelle() {
  const FAELLE = [];
  const inhalt = document.getElementById('fallInhalt');
  const bild = document.getElementById('fallBild');
  const liste = [...document.querySelectorAll('#fallListe li')];
  if (!inhalt) return;
  let ist = -1;

  const setze = (i) => {
    if (i === ist) return;
    ist = i;
    const f = FAELLE[i];
    liste.forEach((li, k) => li.classList.toggle('ist', k === i));
    gsap.to(inhalt, {
      opacity: 0, y: 14, duration: T_FLAECHE, ease: KURVE,
      onComplete: () => {
        inhalt.querySelector('[data-feld="titel"]').textContent = f.titel;
        inhalt.querySelector('[data-feld="jahr"]').textContent = f.jahr;
        inhalt.querySelector('[data-feld="dauer"]').textContent = f.dauer;
        inhalt.querySelector('[data-feld="pillen"]').innerHTML =
          f.pillen.map((p) => `<span>${p}</span>`).join('');
        /* Der Knopf muss mitwandern — sonst zeigt er beim zweiten Fall
           noch auf die Fallstudie des ersten. */
        inhalt.querySelector('[data-feld="link"]').href = f.link;
        gsap.to(inhalt, { opacity: 1, y: 0, duration: T_FARBE, ease: KURVE });
      },
    });
    gsap.to(bild, {
      opacity: 0, scale: 1.04, duration: T_FLAECHE, ease: KURVE,
      onComplete: () => {
        bild.src = f.bild;
        gsap.to(bild, { opacity: 1, scale: 1, duration: T_BILD, ease: KURVE });
      },
    });
  };

  document.querySelectorAll('.fall__ausloeser').forEach((t, i) => {
    ScrollTrigger.create({ trigger: t, start: 'top 60%', end: 'bottom 60%',
      onToggle: (s) => s.isActive && setze(i) });
  });
  liste.forEach((li, i) => li.addEventListener('click', () => setze(i)));
  setze(0);
})();

/* ── Team-Lamellen ──────────────────────────────────────────────
   Vorlage: dribbble.com/shots/25478160. Der angesteuerte Streifen
   fährt auf, die anderen weichen. Drei Auslöser, alle nötig:
     · pointerenter — der eigentliche Hover
     · focus        — sonst ist die Sektion mit der Tastatur tot
     · click        — auf dem Handy gibt es keinen Hover
   Beim Verlassen bleibt der zuletzt gewählte Streifen offen. Ein
   Zurückspringen auf einen Standard liest sich wie ein Fehler, nicht
   wie eine Entscheidung — und flackert, wenn man quer drüberfährt. */
(function lamellen() {
  const feld = document.getElementById('lamellen');
  if (!feld) return;
  const streifen = [...feld.querySelectorAll('.lamelle')];
  const waehle = (s) => {
    if (s.classList.contains('ist')) return;
    streifen.forEach((x) => {
      const ist = x === s;
      x.classList.toggle('ist', ist);
      x.setAttribute('aria-pressed', ist ? 'true' : 'false');
    });
  };
  streifen.forEach((s) => {
    s.addEventListener('pointerenter', () => waehle(s));
    s.addEventListener('focus', () => waehle(s));
    s.addEventListener('click', () => waehle(s));
  });
})();

/* ── Preise: Ziffernrolle (kein Hochzählen) ─────────────────── */
(function preise() {
  const knoepfe = [...document.querySelectorAll('#schalter button')];
  if (!knoepfe.length) return;
  const setze = (takt) => {
    knoepfe.forEach((k) => k.classList.toggle('ist', k.dataset.takt === takt));
    document.body.classList.toggle('langtakt', takt === 'lang');
  };
  knoepfe.forEach((k) => k.addEventListener('click', () => setze(k.dataset.takt)));
  /* Anfangszustand aus dem Markup uebernehmen: voreingestellt ist die
     laengere Bindung, weil dort der niedrigere Preis steht. */
  const start = knoepfe.find((k) => k.classList.contains('ist'));
  if (start) setze(start.dataset.takt);
})();

/* ── FAQ-Akkordeon mit Höhen-Animation ──────────────────────── */
(function akkordeon() {
  const zeilen = [...document.querySelectorAll('#faq .fr')];
  if (!zeilen.length) return;
  const zu = (fr) => {
    const h = fr.querySelector('.fr__huelle');
    h.style.height = h.scrollHeight + 'px';
    requestAnimationFrame(() => { h.style.height = '0px'; });
    fr.classList.remove('ist');
    fr.querySelector('.fr__kopf').setAttribute('aria-expanded', 'false');
  };
  const auf = (fr) => {
    const h = fr.querySelector('.fr__huelle');
    h.style.height = h.querySelector('.fr__leib').offsetHeight + 'px';
    fr.classList.add('ist');
    fr.querySelector('.fr__kopf').setAttribute('aria-expanded', 'true');
    const fertig = (e) => {
      if (e.propertyName !== 'height') return;
      if (fr.classList.contains('ist')) h.style.height = 'auto';
      h.removeEventListener('transitionend', fertig);
    };
    h.addEventListener('transitionend', fertig);
  };
  zeilen.forEach((fr) => {
    const kopf = fr.querySelector('.fr__kopf');
    kopf.addEventListener('click', () => {
      const offen = fr.classList.contains('ist');
      zeilen.forEach((a) => { if (a.classList.contains('ist')) zu(a); });
      if (!offen) auf(fr);
      zeileHalten(kopf, 340);   /* Aufklappen dauert jetzt .3s, nicht .46s */
    });
  });
})();

/* ── Bild-Hover: scale 1.1 (gemessen) ───────────────────────── */
(function bildhover() {
  document.querySelectorAll('.fall__bild').forEach((w) => {
    const img = w.querySelector('img');
    if (!img) return;
    w.addEventListener('pointerenter', () => gsap.to(img, { scale: 1.06, duration: T_BILD, ease: KURVE }));
    w.addEventListener('pointerleave', () => gsap.to(img, { scale: 1, duration: T_BILD, ease: KURVE }));
  });
})();

/* ── Kontakt: Terminwahl und Versand ─────────────────────────
   Eigener Kalender statt <input type="date">, weil der System-Dialog
   in jedem Browser anders aussieht und die Seite dort verlässt.
   Wählbar sind nur Werktage ab morgen, drei Monate weit. Ohne
   Serverteil kann das Formular nichts verschicken — der Knopf öffnet
   deshalb das Mailprogramm mit allem Ausgefüllten. */
(function termin() {
  const kal = document.getElementById('kal');
  const form = document.getElementById('fm');
  if (!kal || !form) return;

  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli',
    'August', 'September', 'Oktober', 'November', 'Dezember'];
  const ZEITEN = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

  const raster = document.getElementById('kalRaster');
  const monatFeld = document.getElementById('kalMonat');
  const slotFeld = document.getElementById('kalSlots');
  const slots = document.getElementById('slots');
  const zusammen = document.getElementById('fmGewaehlt');
  const pfeile = [...kal.querySelectorAll('.kal__pfeil')];

  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const frueh = new Date(heute); frueh.setDate(frueh.getDate() + 1);
  const spaet = new Date(heute); spaet.setMonth(spaet.getMonth() + 3);
  let monat = new Date(heute.getFullYear(), heute.getMonth(), 1);
  let tag = null, zeit = null;

  const gleich = (a, b) => a && b && a.getTime() === b.getTime();
  const lesbar = (d) => d.getDate() + '. ' + MONATE[d.getMonth()] + ' ' + d.getFullYear();

  const melden = () => {
    const fertig = tag && zeit;
    zusammen.textContent = fertig
      ? lesbar(tag) + ' um ' + zeit + ' Uhr'
      : tag ? lesbar(tag) + ' — noch eine Uhrzeit wählen'
            : 'Noch kein Termin gewählt';
    zusammen.classList.toggle('ist', !!fertig);
  };

  const zeichneSlots = () => {
    slots.innerHTML = '';
    ZEITEN.forEach((z) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = z;
      b.classList.toggle('ist', z === zeit);
      /* Die Zeiten stehen von Anfang an da, nur noch nicht waehlbar.
         Blendete ich sie erst nach der Tagwahl ein, wuchs die Karte
         mitten in der Eingabe um 90 px. */
      b.disabled = !tag;
      b.addEventListener('click', () => {
        zeit = z;
        [...slots.children].forEach((x) => x.classList.toggle('ist', x === b));
        melden();
      });
      slots.appendChild(b);
    });
  };

  const zeichne = () => {
    monatFeld.textContent = MONATE[monat.getMonth()] + ' ' + monat.getFullYear();
    /* getDay() zählt ab Sonntag — wir starten die Woche am Montag. */
    const versatz = (new Date(monat.getFullYear(), monat.getMonth(), 1).getDay() + 6) % 7;
    const letzter = new Date(monat.getFullYear(), monat.getMonth() + 1, 0).getDate();
    raster.innerHTML = '';
    for (let i = 0; i < versatz; i++) {
      const l = document.createElement('span'); l.className = 'kal__leer';
      raster.appendChild(l);
    }
    for (let d = 1; d <= letzter; d++) {
      const datum = new Date(monat.getFullYear(), monat.getMonth(), d);
      const wochenende = datum.getDay() === 0 || datum.getDay() === 6;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'kal__tag';
      /* Gleicher Aufbau wie die Menuepunkte oben: Flaeche, Zahl und
         eine zweite Zahl, die beim Hover hereinrollt. */
      b.innerHTML = '<span class="kal__bg" aria-hidden="true"></span>'
        + '<span class="kal__t">' + d + '</span>'
        + '<span class="kal__t kal__t--neu" aria-hidden="true">' + d + '</span>';
      b.disabled = wochenende || datum < frueh || datum > spaet;
      if (gleich(datum, heute)) b.classList.add('heute');
      if (gleich(datum, tag)) b.classList.add('ist');
      b.addEventListener('click', () => {
        tag = datum; zeit = null;
        zeichne(); zeichneSlots(); melden();
      });
      raster.appendChild(b);
    }
    pfeile[0].disabled = monat <= new Date(heute.getFullYear(), heute.getMonth(), 1);
    pfeile[1].disabled = monat >= new Date(spaet.getFullYear(), spaet.getMonth(), 1);
  };

  pfeile.forEach((p) => p.addEventListener('click', () => {
    monat = new Date(monat.getFullYear(), monat.getMonth() + (+p.dataset.schritt), 1);
    zeichne();
  }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const w = (n) => (form.elements[n].value || '').trim();
    /* reportValidity statt eigener Pruefung: der Browser springt zum
       ersten leeren Pflichtfeld UND sagt, was fehlt. Vorher wurde nur
       stumm fokussiert — wer nicht hinsah, klickte ins Leere. */
    if (!form.reportValidity()) return;
    const zeilen = [
      'Name: ' + w('name'),
      'Unternehmen: ' + w('firma'),
      'E-Mail: ' + w('mail'),
      'Telefon: ' + w('tel'),
      'Wunschtermin: ' + (tag && zeit ? lesbar(tag) + ', ' + zeit + ' Uhr' : 'offen'),
      '', w('text') || '',
    ];
    location.href = 'mailto:hallo@klartext-digital.ch'
      + '?subject=' + encodeURIComponent('Anfrage über die Website — ' + w('name'))
      + '&body=' + encodeURIComponent(zeilen.join('\n'));
  });

  zeichne(); zeichneSlots(); melden();
})();

/* ── Die Arbeitsweise-Grafik bremst in der Mitte aus ────────────
   Kein Pin: der haelt schlagartig an und laesst genauso schlagartig
   wieder los — beides sieht man als Ruck. Stattdessen bekommt die
   Grafik beim Durchscrollen einen Gegenversatz, der weich aufgebaut
   und weich wieder abgebaut wird. Genau in der Mitte hebt er die
   Scrollbewegung vollstaendig auf: die Grafik steht dort still, ohne
   dass irgendwo eine Kante in der Bewegung liegt.

   Die Rechnung dahinter: die Grafik wandert normal mit -1 Punkt je
   gescrolltem Punkt. Mit dem Versatz A ueber die Strecke D wird daraus
   -1 + A*g'(p)/D. Bei der Glaettungskurve g(p) = p*p*(3-2p) ist die
   groesste Steigung 1,5 (in der Mitte) — mit A = D/1,5 wird der
   Ausdruck dort exakt null.

   Gehalten wird nicht die Bildmitte, sondern der Schwerpunkt der drei
   Kreise. Der liegt bei 395 von 1000 Einheiten der Zeichenflaeche, also
   10,5 Prozent ueber der Mitte — ohne diese Korrektur sitzen die Kreise
   sichtbar zu hoch im Fenster, weil der Platz fuer die Beschriftungen
   unten im Ruhezustand leer ist. */
(() => {
  /* Abgeschaltet 27.11.2026 (Auftraggeber: "den Effekt der Verzoegerung
     raus"): die Kreise scrollen normal mit. */
  return;
  const graf = document.querySelector('.wiewir__bild');
  const bild = graf && graf.querySelector('.ag');
  if (!bild) return;
  const glatt = (p) => p * p * (3 - 2 * p);

  gsap.matchMedia().add(
    '(min-width: 900px) and (prefers-reduced-motion: no-preference)',
    () => {
      let D = 0, A = 0, hoch = 0;
      const messen = () => {
        D = Math.round(innerHeight * 0.85);
        A = Math.round(D / 1.5);
        hoch = Math.round(bild.getBoundingClientRect().height * 0.105);
        /* Der Versatz braucht Platz, sonst rueckt die Grafik in den
           folgenden Abschnitt hinein. */
        graf.style.marginBottom = A + 'px';
      };
      messen();

      const st = ScrollTrigger.create({
        trigger: graf,
        start: () => 'center center+=' + (hoch + D / 6),
        end: () => '+=' + D,
        invalidateOnRefresh: true,
        onRefreshInit: messen,
        onUpdate: (self) => gsap.set(bild, { y: A * glatt(self.progress) }),
        onLeave: () => gsap.set(bild, { y: A }),
        onLeaveBack: () => gsap.set(bild, { y: 0 }),
      });

      return () => {
        st.kill();
        graf.style.marginBottom = '';
        gsap.set(bild, { clearProps: 'y' });
      };
    },
  );
})();

/* ── Zurueck nach oben ──────────────────────────────────────────
   Faehrt ueber Lenis, damit die Rueckreise dieselbe Bewegung hat wie
   jedes andere Scrollen der Seite. Sichtbar ab anderthalb
   Fensterhoehen — davor waere der Weg nach oben kuerzer als der Griff
   zum Knopf. */
(() => {
  const knopf = document.getElementById('hoch');
  if (!knopf) return;
  const pruefe = () => knopf.classList.toggle('ist', scrollY > innerHeight * 1.5);
  pruefe();
  lenis.on('scroll', pruefe);
  addEventListener('resize', pruefe);
  knopf.addEventListener('click', () => lenis.scrollTo(0, { duration: 1.1 }));
})();

addEventListener('load', () => ScrollTrigger.refresh());

/* ── Foto auf der Trennlinie ────────────────────────────────────
   Die Copyright-Zeile bricht je nach Breite ein- oder zweizeilig um.
   Ihre echte Hoehe ab der Linie geht als --fuss-zeile an die Fusszeile,
   damit das Foto immer genau auf der Linie steht (23.10.2026). */
(function fussLinie() {
  const fuss = document.querySelector('.fuss');
  const recht = fuss && fuss.querySelector('.fuss__recht');
  if (!recht) return;
  const setzen = () => {
    const h = recht.getBoundingClientRect().height;
    fuss.style.setProperty('--fuss-zeile', h + 'px');
  };
  setzen();
  if ('ResizeObserver' in window) new ResizeObserver(setzen).observe(recht);
  document.fonts && document.fonts.ready.then(setzen);
})();

/* Projektseiten (24.11.2026): Navigation dunkel, solange das Kopffoto unter
   ihr liegt; danach wieder die helle Pille. */
(() => {
  const kopf = document.querySelector('.fallkopf');
  const nav = document.querySelector('.nav__pille');
  if (!kopf || !nav || !('IntersectionObserver' in window)) return;
  const html = document.documentElement;
  let io;
  const beobachten = () => {
    if (io) io.disconnect();
    const unten = Math.round(nav.getBoundingClientRect().bottom);
    io = new IntersectionObserver(([e]) => html.classList.toggle('nav-hell', !e.isIntersecting),
      { rootMargin: `-${unten}px 0px 0px 0px` });
    io.observe(kopf);
  };
  beobachten();
  addEventListener('resize', () => { clearTimeout(beobachten.t); beobachten.t = setTimeout(beobachten, 200); });
})();

/* Startseite (Auftraggeber 26.11.2026): Kopf-Morph. Der Kopf steht in
   .kopfhuelle (sticky). Phase 1 (erste 60svh, Handy 30svh): die Ebenen
   loesen sich mit eigener Geschwindigkeit, die Wortmarke gleitet als Ganzes
   nach oben weg (nie zerlegt), die kleinen Texte gehen mit, die Frau kommt
   naeher, der Hintergrund weicht langsam. Phase 2: .vorhang schiebt sich
   darueber, der Kopf dunkelt ab und weicht leicht zurueck. scrub am Scrollweg. */
(() => {
  const huelle = document.querySelector('.kopfhuelle');
  if (!huelle || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const kopf = huelle.querySelector('.buehne');
  const frau = kopf.querySelector('.foto__frau');
  const foto = kopf.querySelector('.foto__bild:not(.foto__frau):not(.foto__leer)');
  const leer = kopf.querySelector('.foto__leer');
  const dunkel = kopf.querySelector('.kf__dunkel');
  const wort = kopf.querySelector('.kf__logo');
  const oben = kopf.querySelector('.kf__klein');
  const unten = kopf.querySelectorAll('.kf__leistungen, .kf__start, .kf__satz');

  const mm = gsap.matchMedia();
  mm.add({ breit: '(min-width: 821px)', schmal: '(max-width: 820px)' }, (ctx) => {
    const { breit } = ctx.conditions;
    /* Vorlage unanim.studio: kein Stillstand, der Vorhang (Rest der Seite)
       schiebt sich ab dem ersten Scrollen hoch. Der Morph laeuft ueber
       denselben Weg (eine Fensterhoehe) darunter weiter. Die Wortmarke
       steigt schneller als der Vorhang und ist weg, bevor er sie erreicht. */
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: huelle, start: 'top top', end: () => '+=' + innerHeight,
        scrub: 0.6, invalidateOnRefresh: true,
      },
    });

    /* Alle Texte im Kopf ziehen als EIN Block gleichmaessig hoch, gleiche
       Geschwindigkeit, nichts ueberlappt (Auftraggeber 26.11.2026). */
    const texte = [oben, wort, ...unten];
    tl.to(texte, { y: () => -innerHeight * 0.7, duration: 0.7 }, 0)
      .to(texte, { autoAlpha: 0, duration: 0.3 }, 0.32)
      /* Frau waechst nach aussen und deckt so ihr Abbild im Foto. */
      .to(frau, { scale: breit ? 1.2 : 1.14, yPercent: -4, duration: 1, ease: 'power1.inOut' }, 0)
      /* Unter der Frau liegt ab dem ersten Scrollen ein Hintergrund ohne sie. */
      .to(leer, { opacity: 1, duration: 0.06 }, 0)
      /* Bild waechst von unten her mit, damit oben beim Absenken keine
         dunkle Luecke aufgeht (Auftraggeber 26.11.2026). */
      .to([foto, leer], { yPercent: 3, scale: 1.08, transformOrigin: '50% 100%', filter: 'blur(2px)', duration: 0.6 }, 0)
      .to(dunkel, { opacity: 0.7, duration: 0.8 }, 0.2);
      /* Kopf bleibt in voller Groesse, der Vorhang schiebt sich nur darueber (Auftraggeber 26.11.2026). */

    return () => gsap.set([wort, oben, ...unten, frau, foto, leer, dunkel, kopf], { clearProps: 'all' });
  });
})();

/* Titel-Effekt nach Vorlage Belfast (Auftraggeber 26.11.2026, gemessen):
   jedes Wort blendet einzeln ein, opacity 0 -> 1, blur 10px -> 0,
   y 10px -> 0, Woerter versetzt, sobald der Titel ins Bild kommt.
   Elemente im Titel (Schreibschrift-Wort, Punkt) bewegen sich als Ganzes. */
(() => {
  const titel = document.querySelectorAll('.sk h2, .uu-titel, .uu-aussage, .uu-kopf__titel');
  if (!titel.length) return;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zerlegen = (el, liste) => {
    [...el.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const teile = n.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        teile.forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
          const w = document.createElement('span');
          w.className = 'wort-e'; w.textContent = t;
          frag.appendChild(w); liste.push(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) {
        if (n.tagName === 'SPAN' && !n.classList.contains('wort')) zerlegen(n, liste);
        else if (n.tagName !== 'BR') {
          /* Punkt/Satzzeichen direkt hinter einem Wort gehoert zu diesem Wort,
             sonst faellt er als eigenes inline-block aus der Zeile. */
          const vor = n.previousSibling;
          if ((n.tagName === 'I' || n.classList.contains('punkt')) && vor && vor.nodeType === 1 && vor.classList.contains('wort-e')) { vor.appendChild(n); return; }
          n.classList.add('wort-e'); liste.push(n);
        }
      }
    });
    return liste;
  };
  titel.forEach((h) => {
    const woerter = zerlegen(h, []);
    if (ruhig || !woerter.length) return;
    gsap.set(woerter, { autoAlpha: 0, filter: 'blur(10px)', y: 10 });
    ScrollTrigger.create({
      trigger: h, start: 'top 88%', once: true,
      onEnter: () => gsap.to(woerter, {
        autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.75, ease: 'power2.out',
        stagger: Math.min(0.07, 0.6 / woerter.length), clearProps: 'filter,transform',
      }),
    });
  });
  /* Notbremse: nach 3 s ohne Ausloeser (Pane, Hintergrund-Tab) alles zeigen,
     aber nur Titel, die schon im Bild stehen. */
  setTimeout(() => titel.forEach((h) => {
    const r = h.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) gsap.set(h.querySelectorAll('.wort-e'), { autoAlpha: 1, filter: 'none', y: 0 });
  }), 3000);
})();
