/**
 * De inhoud in 3D: secties als panelen in de ruimte.
 *
 * Elke sectie (behalve de hero, die zijn eigen beweging heeft) krijgt
 * perspectief, en haar inhoudsblok kantelt terwijl het in en uit beeld schuift:
 * komt het van onderen binnen, dan ligt het achterover en iets dieper in de
 * ruimte; staat het in beeld, dan ligt het plat en scherp; verlaat het boven het
 * scherm, dan kantelt het de andere kant op weg.
 *
 * Wat dit bewust NIET doet: het scrollen beïnvloeden. Er wordt niets gepind en
 * niets aan de scrollpositie veranderd; dit leest alleen de positie die de
 * browser al heeft, en zet een transform op een blok dat verder door niets
 * anders wordt geanimeerd. De kaarten binnenin houden hun eigen animaties
 * (reveal, secties.js, diensten.js) — die zitten op andere elementen, dus niets
 * vecht om dezelfde eigenschap.
 *
 * Werkt los van de 3D-achtergrond: ook zonder WebGL voelt de site zo diep.
 * Onder "minder beweging" doet het niets.
 */

const SECTIES = ['diensten', 'waarom', 'portfolio', 'prijzen', 'werkwijze', 'over', 'faq', 'contact'];

// Zacht in en uit: begint en eindigt rustig, zodat het paneel niet "klikt".
const zacht = (t) => t * t * (3 - 2 * t);
const klem = (t) => Math.min(1, Math.max(0, t));

export function initDiepte() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const panelen = SECTIES
    .map((id) => document.getElementById(id))
    .filter(Boolean)
    .map((sectie) => {
      const paneel = sectie.querySelector(':scope > .relative');
      if (!paneel) return null;
      sectie.classList.add('diepte-sectie');
      paneel.classList.add('diepte-paneel');
      return { sectie, paneel, vorige: '' };
    })
    .filter(Boolean);
  if (!panelen.length) return;
  document.documentElement.classList.add('diepte');

  let uit = false; // tijdens het (her)meten van ScrollTrigger even alles plat

  function zet(p, waarde) {
    if (waarde === p.vorige) return;
    p.vorige = waarde;
    p.paneel.style.transform = waarde;
  }

  function bijwerken() {
    const vh = window.innerHeight;
    const smal = window.innerWidth < 768;
    const sterkte = smal ? 0.6 : 1;
    // Eerst alles meten, dan alles schrijven: afwisselend lezen en schrijven
    // dwingt de browser om tussendoor telkens opnieuw de stijl te berekenen.
    const maten = panelen.map((p) => p.sectie.getBoundingClientRect());
    panelen.forEach((p, k) => {
      if (uit) { zet(p, ''); return; }
      const r = maten[k];
      if (r.bottom < -vh * 0.2 || r.top > vh * 1.2) return; // ver buiten beeld: niets doen
      // Binnenkomen: van de onderrand tot op 62% van het scherm.
      const binnen = zacht(klem((vh - r.top) / (vh * 0.38)));
      // Weggaan: van 28% boven tot de bovenrand.
      const weg = zacht(klem((vh * 0.28 - r.bottom) / (vh * 0.28)));
      const draai = ((1 - binnen) * 20 - weg * 14) * sterkte;
      const diepte = (-(1 - binnen) * 180 - weg * 120) * sterkte;
      const schuif = (1 - binnen) * 40 * sterkte;
      // Helemaal plat = geen transform, zodat de tekst gegarandeerd scherp is.
      if (Math.abs(draai) < 0.05 && Math.abs(diepte) < 0.5) zet(p, '');
      else zet(p, `translate3d(0, ${schuif.toFixed(1)}px, ${diepte.toFixed(1)}px) rotateX(${draai.toFixed(2)}deg)`);
    });
  }

  let wacht = false;
  function opScroll() {
    if (wacht) return;
    wacht = true;
    requestAnimationFrame(() => { wacht = false; bijwerken(); });
  }

  window.addEventListener('scroll', opScroll, { passive: true });
  window.addEventListener('resize', opScroll);

  // ScrollTrigger meet de posities van de kaarten binnenin. Doet hij dat terwijl
  // een paneel gekanteld staat, dan meet hij scheef. Dus: tijdens het meten even
  // plat, daarna terug.
  const ST = window.ScrollTrigger;
  if (ST && typeof ST.addEventListener === 'function') {
    ST.addEventListener('refreshInit', () => { uit = true; bijwerken(); });
    ST.addEventListener('refresh', () => { uit = false; bijwerken(); });
  }

  bijwerken();
}
