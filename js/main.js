/**
 * Startpunt van alle JavaScript op de site.
 *
 * Alles stond tot september 2026 in één groot script onderaan index.html. Het
 * probleem daarmee: de pagina verbergt inhoud tot JavaScript die weer zichtbaar
 * maakt, dus één fout ergens bovenin dat script liet de halve site onzichtbaar
 * achter terwijl de server netjes meldde dat alles in orde was.
 *
 * Daarom start elk onderdeel hier apart en afgeschermd. Valt er één om, dan
 * blijft de rest gewoon werken, en de inhoud wordt hoe dan ook zichtbaar
 * gemaakt.
 */

import { initBackground } from './background.js';
import { initNav } from './nav.js';
import { initForm } from './form.js';
import { initHero } from './hero.js';
import { initReveal, toonAlles } from './reveal.js';
import { initSecties } from './secties.js';
import { initDiensten } from './diensten.js';
import { initMicro } from './micro.js';
import { initLaadscherm } from './laadscherm.js';
import { initDiepte } from './diepte.js';

/**
 * Mag de 3D-achtergrond hier draaien? Niet bij "minder beweging", niet bij
 * databesparing, niet op een toestel met heel weinig geheugen, en uiteraard niet
 * zonder WebGL. Met ?3d=uit in de adresbalk is hij altijd uit (handig om te
 * vergelijken), met ?3d=aan wordt de prestatiecontrole overgeslagen (testen).
 */
function wilDrieD() {
  try {
    const zoek = window.location.search;
    if (/[?&]3d=uit\b/.test(zoek)) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const verbinding = navigator.connection;
    if (verbinding && verbinding.saveData) return false;
    if (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory < 2) return false;
    const proef = document.createElement('canvas');
    const gl = proef.getContext('webgl2') || proef.getContext('webgl');
    if (!gl) return false;
    // De proefcontext meteen weer vrijgeven: browsers staan maar een beperkt
    // aantal WebGL-contexten tegelijk toe.
    const verlies = gl.getExtension('WEBGL_lose_context');
    if (verlies) verlies.loseContext();
    return true;
  } catch (e) {
    return false;
  }
}

let gewoneAchtergrondGestart = false;
function startGewoneAchtergrond() {
  if (gewoneAchtergrondGestart) return;
  gewoneAchtergrondGestart = true;
  start('achtergrond (gewoon)', initBackground);
}

function start(naam, fn) {
  try {
    fn();
    return true;
  } catch (err) {
    console.error(`[elleven] onderdeel "${naam}" kon niet starten:`, err);
    return false;
  }
}

// Het laadscherm als eerste: die overlay hangt voor de pagina en moet zo snel
// mogelijk aan zijn korte reeks beginnen.
start('laadscherm', initLaadscherm);

// Jaartal in de voettekst.
start('voettekst', () => {
  const jaar = document.getElementById('year');
  if (jaar) jaar.textContent = new Date().getFullYear();
});

// De animatielaag eerst: die bepaalt of inhoud zichtbaar wordt. Mislukt hij,
// dan zetten we alles alsnog meteen zichtbaar.
if (!start('animaties', initReveal)) {
  toonAlles();
}

// De sectie-choreografie komt ná de basis: die claimt de elementen met een
// eigen opbouw. Valt dit om, dan heeft de basis hierboven alles al gedekt.
start('sectie-animaties', initSecties);
start('diensten', initDiensten);
start('micro-interacties', initMicro);
// Ná de sectie-animaties: die meten de posities van de kaarten, en dat moet
// gebeuren terwijl de panelen nog plat liggen.
start('diepte', initDiepte);

start('hero', initHero);
start('navigatie', initNav);
start('formulier', initForm);
// De achtergrond: de 3D-vlucht (js/scene3d.js) waar het toestel dat aankan,
// anders de gewone sterrenachtergrond. De 3D-module is groot en wordt daarom pas
// hier, los van de rest, ingeladen — de pagina zelf wacht er niet op.
// De gewone sterrenachtergrond draait altijd: zonder 3D als enige achtergrond,
// met 3D als extra laag erboven (sterren, datanetwerk, vallende sterren).
start('achtergrond', () => {
  startGewoneAchtergrond();
  if (!wilDrieD()) return;
  const forceer = /[?&]3d=aan\b/.test(window.location.search);
  import('./scene3d.js')
    .then(({ startScene3D }) => startScene3D({ bijOpgeven: startGewoneAchtergrond, forceer }))
    .catch((err) => {
      console.error('[elleven] 3D-achtergrond kon niet starten — gewone achtergrond:', err);
      startGewoneAchtergrond();
    });
});

// Allerlaatste vangnet. Draaien de scroll-animaties, dan is inhoud die nog
// onzichtbaar is gewoon inhoud waar de bezoeker nog niet naartoe gescrold heeft —
// daar blijven we vanaf. Alleen wanneer er helemaal geen animaties actief zijn
// én er toch iets verborgen staat, is er echt iets misgegaan en tonen we alles.
window.setTimeout(() => {
  const ST = window.ScrollTrigger;
  const animatiesDraaien = Boolean(ST && typeof ST.getAll === 'function' && ST.getAll().length);
  if (animatiesDraaien) return;

  const verborgen = document.querySelector('.reveal:not(.in-view), .anim-verborgen');
  if (!verborgen) return;
  if (window.getComputedStyle(verborgen).opacity === '0') {
    console.warn('[elleven] inhoud bleef verborgen — vangnet toont alles alsnog.');
    toonAlles();
  }
}, 4000);
