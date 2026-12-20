/**
 * 3D-achtergrond: een website die live in code wordt opgebouwd.
 *
 * BRONBESTAND. De browser laadt dit niet rechtstreeks: `npm run build:3d` (vanuit
 * build/) bundelt het samen met de stukken van Three.js die het gebruikt tot
 * js/scene3d.js. Bewerk dus dit bestand en bouw opnieuw; js/scene3d.js is
 * gegenereerd.
 *
 * HOE HET WERKT (december 2026, vervangt de "vlucht door de ruimte")
 * Achter de pagina hangt één vast WebGL-canvas met een kleine "werkplaats" in 3D:
 *  - een browservenster waarin de website stap voor stap verschijnt: eerst
 *    stippellijnen (wireframe), dan ingekleurde blokken, en helemaal onderaan
 *    de pagina een groen "live"-label. Hoe ver de bouw staat, volgt de
 *    scrollpositie: bovenaan is het venster leeg, onderaan is de site af;
 *  - een code-editor waarin code wordt getypt die bij de sectie in beeld past
 *    (HTML bij de hero, de pakketten bij de prijzen, het formulier bij contact…);
 *  - een tweede editor met stijlregels en een terminal met de bouwstappen;
 *  - lijnen met lichtpulsen van de editors naar het browservenster, en zwevende
 *    codetekens (</>, { }, =>) die naar de website toe drijven.
 * De camera vliegt nergens heen: hij staat stil en beweegt alleen licht mee met
 * de muis en het scrollen, zodat de panelen diepte krijgen.
 *
 * WAT HET BEWUST NIET DOET
 * Het neemt het scrollen nooit over. Er wordt niets gepind en er wordt niet aan de
 * scrollpositie getrokken: de pagina scrolt volledig native, de scène leest
 * alleen de positie die de browser zelf al heeft. Dat is de afspraak uit
 * september 2026 ("natuurlijke scrollervaring > spectaculaire animatie").
 *
 * Verder:
 *  - de inhoud staat in gewone HTML erboven: leesbaar, doorzoekbaar, toegankelijk;
 *  - alles is decoratief (aria-hidden, pointer-events: none);
 *  - geen verzonnen klanten of cijfers: de getypte code gebruikt alleen wat ook
 *    echt op de site staat;
 *  - draait niet bij "minder beweging", zonder WebGL of met databesparing — dan
 *    blijft alleen de gewone sterrenachtergrond (js/background.js);
 *  - meet zijn eigen beeldsnelheid en schakelt terug, of geeft het helemaal op,
 *    wanneer een toestel het niet trekt;
 *  - pauzeert wanneer het tabblad niet zichtbaar is.
 */

import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Line,
  LineBasicMaterial,
  MeshBasicMaterial,
  MeshStandardMaterial,
  AmbientLight,
  DirectionalLight,
  PointLight,
  CanvasTexture,
  Sprite,
  SpriteMaterial,
  AdditiveBlending,
  CatmullRomCurve3,
  Vector3,
  SRGBColorSpace,
  LinearFilter,
  Quaternion,
  Euler,
} from 'three';
import { RoundedBoxGeometry } from '../../build/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* ================================================================ instellingen */

const NEON = '#39ff9e';
const CYAAN = '#22d3ee';
const VIOLET = '#a78bfa';
const ROZE = '#f472b6';
const GEEL = '#fde68a';
const GRIJS = '#5b6470';
const TEKST = '#d7dde5';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
const TYPSNELHEID = 34;   // tekens per seconde in de editors
const VERVERS = 1 / 24;   // hoe vaak de schermen (canvas-texturen) hertekend worden

/* ====================================================== code per sectie ===== */

// Wat de hoofdeditor typt terwijl een sectie in beeld staat. Alleen inhoud die ook
// echt op de site staat: geen verzonnen klanten, cijfers of beloftes.
const CODE = {
  hero: ['index.html', `<section id="hero">
  <h1 class="hero-titel">
    Meer aanvragen.
    <span>Minder administratie.</span>
  </h1>
  <a href="#contact" class="knop-neon">
    Plan een gratis kennismaking
  </a>
</section>`],
  diensten: ['diensten.js', `const diensten = [
  'Websites',
  'Online afspraken',
  'WhatsApp-booking',
  'Klantenbeheer',
];

diensten.forEach((d) => {
  rooster.append(kaart(d));
});`],
  waarom: ['styles.css', `.kaart {
  border-radius: 28px;
  background: rgba(20, 20, 24, .5);
  transition: transform .4s ease;
}

.kaart:hover {
  transform: translateY(-6px);
  box-shadow: 0 0 50px #39ff9e55;
}`],
  portfolio: ['portfolio.html', `<article class="project">
  <img src="moerman.jpg"
       alt="Garage Moerman Performance">
  <h3>Garage Moerman Performance</h3>
  <a class="knop">
    Bekijk de website
  </a>
</article>`],
  prijzen: ['prijzen.js', `const pakketten = {
  basic: 399,
  professional: 749,
  maatwerk: 1249,
};

for (const [naam, prijs] of
     Object.entries(pakketten)) {
  toonPakket(naam, prijs);
}`],
  werkwijze: ['werkwijze.js', `const stappen = [
  'Kennismaken',
  'Ontwerp & bouw',
  'Goedkeuring',
  'Live & ondersteuning',
];

stappen.map((s, i) =>
  tijdlijn.stap(i + 1, s));`],
  over: ['over.html', `<section id="over">
  <h2>Over Elleven</h2>
  <p>
    Websites en automatisering
    voor zelfstandigen in België.
  </p>
</section>`],
  faq: ['faq.css', `details.vraag summary {
  cursor: pointer;
  font-weight: 600;
}

details.vraag[open] summary {
  color: #39ff9e;
}`],
  contact: ['contact.html', `<form name="contact"
      data-netlify="true">
  <input name="naam" required>
  <input type="email" name="email">
  <textarea name="bericht"></textarea>
  <button>Plan een kennismaking</button>
</form>`],
};

// De tweede editor typt doorlopend deze stukjes, los van de sectie.
const BIJCODE = [
  ['tailwind.config.js', `colors: {
  neon: '#39ff9e',
  cyaan: '#22d3ee',
  bg: '#0a0a0c',
},`],
  ['main.js', `import { initNav } from './nav.js';
import { initForm } from './form.js';

start('navigatie', initNav);
start('formulier', initForm);`],
  ['responsive.css', `@media (max-width: 767px) {
  .hero-titel {
    font-size: 2.4rem;
  }
}`],
];

// De terminal: elke regel verschijnt zodra de bouw (de scrollpositie) zo ver is.
const TERMINAL = [
  [0.0, '$ npm run build', TEKST],
  [0.14, '  tailwind → styles.css   ✓', NEON],
  [0.3, '  esbuild  → main.js      ✓', NEON],
  [0.48, '$ git commit -m "nieuwe site"', TEKST],
  [0.62, '$ git push origin main', TEKST],
  [0.76, '  netlify: deploy gestart …', CYAAN],
  [0.9, '  netlify: deploy klaar    ✓', NEON],
  [0.97, '  live op e11even.be ●', NEON],
];

/* ================================================================ kleur code */

const SLEUTELWOORDEN = /^(const|let|for|of|import|from|export|return|function|if|new)$/;

/** Splitst één regel code in gekleurde stukjes (een eenvoudige markering). */
function kleurRegel(regel) {
  const stukken = [];
  const patroon = /(<\/?[\w-]+|\/?>|"[^"]*"?|'[^']*'?|#[0-9a-fA-F]{3,8}\b|\d+(\.\d+)?(px|rem|s)?\b|[.#]?[\w-]+|\s+|.)/g;
  let m;
  while ((m = patroon.exec(regel))) {
    const t = m[0];
    let kleur = TEKST;
    if (/^<\/?[\w-]+$|^\/?>$/.test(t)) kleur = NEON;
    else if (/^["']/.test(t)) kleur = GEEL;
    else if (/^#[0-9a-fA-F]{3,8}$/.test(t) || /^\d/.test(t)) kleur = ROZE;
    else if (SLEUTELWOORDEN.test(t)) kleur = VIOLET;
    else if (/^[\w-]+$/.test(t) && regel[m.index + t.length] === ':') kleur = CYAAN;
    else if (/^[.#][\w-]/.test(t)) kleur = CYAAN;
    else if (/^[{}()[\];,=>]$/.test(t)) kleur = '#8b95a3';
    stukken.push([t, kleur]);
  }
  return stukken;
}

/* =============================================================== de schermen */

/** Een canvas met textuur, om schermen op te tekenen. */
function maakScherm(breedte, hoogte) {
  const canvas = document.createElement('canvas');
  canvas.width = breedte;
  canvas.height = hoogte;
  const ctx = canvas.getContext('2d');
  const textuur = new CanvasTexture(canvas);
  textuur.colorSpace = SRGBColorSpace;
  // Geen mipmaps: die zouden bij elke upload opnieuw berekend worden, en dat gaf
  // het haperen. De schermen staan toch nooit heel klein in beeld.
  textuur.generateMipmaps = false;
  textuur.minFilter = LinearFilter;
  return { canvas, ctx, textuur, b: breedte, h: hoogte };
}

function afgerond(ctx, x, y, b, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + b, y, x + b, y + h, r);
  ctx.arcTo(x + b, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + b, y, r);
  ctx.closePath();
}

function drieBolletjes(ctx, k) {
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc((28 + i * 26) * k, 26 * k, 7.5 * k, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Venstertitelbalk met de drie bolletjes en een tabblad met de bestandsnaam. */
function titelbalk(s, naam, accent) {
  const { ctx, b } = s;
  const k = b / 1024;
  ctx.fillStyle = '#0f1318';
  ctx.fillRect(0, 0, b, 52 * k);
  drieBolletjes(ctx, k);
  ctx.fillStyle = '#171c23';
  afgerond(ctx, 120 * k, 10 * k, 270 * k, 42 * k, 8 * k);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(120 * k, 49 * k, 270 * k, 3 * k);
  ctx.font = `500 ${19 * k}px ${MONO}`;
  ctx.fillStyle = TEKST;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(naam, 140 * k, 31 * k);
}

/** Tekent een editor met de eerste `getypt` tekens van `code` en een cursor. */
function tekenEditor(s, naam, code, getypt, cursorAan, accent) {
  const { ctx, b, h } = s;
  const k = b / 1024;
  ctx.fillStyle = '#0b0e12';
  ctx.fillRect(0, 0, b, h);
  titelbalk(s, naam, accent);

  const regels = code.slice(0, getypt).split('\n');
  const regelH = 34 * k;
  const links = 78 * k;
  ctx.font = `500 ${22 * k}px ${MONO}`;
  ctx.textBaseline = 'middle';
  const maxRegels = Math.floor((h - 80 * k) / regelH);
  const eerste = Math.max(0, regels.length - maxRegels);
  let cx = links, cy = 80 * k;
  for (let i = eerste; i < regels.length; i++) {
    const y = 80 * k + (i - eerste) * regelH;
    ctx.fillStyle = GRIJS;
    ctx.textAlign = 'right';
    ctx.fillText(String(i + 1), 50 * k, y);
    ctx.textAlign = 'left';
    let x = links;
    for (const [t, kleur] of kleurRegel(regels[i])) {
      ctx.fillStyle = kleur;
      ctx.fillText(t, x, y);
      x += ctx.measureText(t).width;
    }
    cx = x; cy = y;
  }
  // Actieve regel licht oplichten, en de knipperende cursor.
  ctx.fillStyle = 'rgba(57,255,158,0.06)';
  ctx.fillRect(0, cy - regelH / 2, b, regelH);
  if (cursorAan) {
    ctx.fillStyle = accent;
    ctx.fillRect(cx + 2 * k, cy - 13 * k, 3 * k, 26 * k);
  }
}

function tekenTerminal(s, bouw, cursorAan) {
  const { ctx, b, h } = s;
  const k = b / 1024;
  ctx.fillStyle = '#07090b';
  ctx.fillRect(0, 0, b, h);
  titelbalk(s, 'terminal', NEON);
  ctx.font = `500 ${24 * k}px ${MONO}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const zichtbaar = TERMINAL.filter(([vanaf]) => bouw >= vanaf);
  const max = Math.floor((h - 80 * k) / (40 * k));
  let y = 92 * k;
  let laatsteX = 30 * k, laatsteY = y;
  for (const [, tekst, kleur] of zichtbaar.slice(-max)) {
    ctx.fillStyle = kleur;
    ctx.fillText(tekst, 30 * k, y);
    laatsteX = 30 * k + ctx.measureText(tekst).width;
    laatsteY = y;
    y += 40 * k;
  }
  if (cursorAan) {
    ctx.fillStyle = TEKST;
    ctx.fillRect(laatsteX + 8 * k, laatsteY - 13 * k, 13 * k, 26 * k);
  }
}

/**
 * Het browservenster: de website zelf, opgebouwd naargelang `bouw` (0 → 1).
 * Elk blok verschijnt eerst als stippellijn (wireframe) en kleurt daarna in. Het
 * blok dat net bijkomt, krijgt een selectiekader met zijn HTML-naam erbij, zoals
 * in de ontwikkelaarstools van een browser.
 */
const BLOKKEN = [
  // [vanaf, x, y, b, h, soort, label]  (in een raster van 1024 × 696)
  [0.02, 0, 52, 1024, 56, 'nav', '<nav>'],
  [0.06, 60, 150, 520, 46, 'titel', '<h1>'],
  [0.1, 60, 206, 440, 46, 'titel2', '<h1>'],
  [0.13, 60, 270, 470, 18, 'tekst', '<p>'],
  [0.15, 60, 298, 400, 18, 'tekst', '<p>'],
  [0.18, 60, 340, 260, 50, 'knop', '<a class="knop">'],
  [0.21, 690, 140, 250, 250, 'logo', '<svg class="logo">'],
  [0.27, 60, 440, 280, 200, 'kaart', '<article>'],
  [0.32, 372, 440, 280, 200, 'kaart', '<article>'],
  [0.37, 684, 440, 280, 200, 'kaart', '<article>'],
  [0.5, 60, 440, 280, 200, 'prijs', '<div class="pakket">'],
  [0.55, 372, 425, 280, 215, 'prijs-uit', '<div class="pakket">'],
  [0.6, 684, 440, 280, 200, 'prijs', '<div class="pakket">'],
  [0.7, 60, 140, 600, 30, 'tijdlijn', '<ol class="werkwijze">'],
  [0.82, 60, 140, 904, 400, 'formulier', '<form>'],
];

function tekenBrowser(s, bouw, tijd) {
  const { ctx, b, h } = s;
  const k = b / 1024;
  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(0, 0, b, h);

  // Adresbalk.
  ctx.fillStyle = '#12161b';
  ctx.fillRect(0, 0, b, 52 * k);
  drieBolletjes(ctx, k);
  ctx.fillStyle = '#1c2128';
  afgerond(ctx, 130 * k, 11 * k, 600 * k, 30 * k, 15 * k);
  ctx.fill();
  ctx.font = `500 ${17 * k}px ${MONO}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9aa4b1';
  ctx.fillText('https://e11even.be', 152 * k, 27 * k);

  // Rasterlijntjes zolang de pagina nog (bijna) leeg is.
  const raster = 0.06 * (1 - Math.min(1, bouw * 4));
  if (raster > 0.003) {
    ctx.strokeStyle = `rgba(255,255,255,${raster})`;
    ctx.lineWidth = 1;
    for (let x = 0; x < b; x += 64 * k) { ctx.beginPath(); ctx.moveTo(x, 52 * k); ctx.lineTo(x, h); ctx.stroke(); }
  }

  // Het onderste deel wisselt: eerst de diensten-kaarten, dan de prijzen, dan de
  // werkwijze en het formulier. Zo "scrolt" de gebouwde site mee met de echte.
  const fase = bouw < 0.47 ? 'boven' : bouw < 0.68 ? 'prijzen' : bouw < 0.8 ? 'werkwijze' : 'contact';
  let nieuwste = null;

  for (const [vanaf, x0, y0, bw, bh, soort, label] of BLOKKEN) {
    if (bouw < vanaf) continue;
    if (soort === 'kaart' && fase !== 'boven') continue;
    if (soort.startsWith('prijs') && fase !== 'prijzen') continue;
    if (soort === 'tijdlijn' && fase !== 'werkwijze') continue;
    if (soort === 'formulier' && fase !== 'contact') continue;
    if ((fase === 'werkwijze' || fase === 'contact') && /titel|tekst|knop|logo/.test(soort)) continue;
    const vul = Math.min(1, (bouw - vanaf) / 0.045); // 0 = alleen stippellijn, 1 = af
    const x = x0 * k, y = y0 * k, bb = bw * k, hh = bh * k;
    nieuwste = { x, y, bb, hh, label, vul };
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.7 * vul;
    tekenBlok(ctx, soort, x, y, bb, hh, k, vul, tijd);
    ctx.restore();
    if (vul < 1) {
      ctx.setLineDash([6 * k, 5 * k]);
      ctx.strokeStyle = 'rgba(34,211,238,0.85)';
      ctx.lineWidth = 2 * k;
      ctx.strokeRect(x, y, bb, hh);
      ctx.setLineDash([]);
    }
  }

  // Selectiekader rond het blok dat net bijkwam, zoals in de ontwikkelaarstools.
  if (nieuwste && nieuwste.vul < 1) {
    const { x, y, bb, hh, label } = nieuwste;
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 2.5 * k;
    ctx.strokeRect(x - 3 * k, y - 3 * k, bb + 6 * k, hh + 6 * k);
    ctx.font = `600 ${16 * k}px ${MONO}`;
    ctx.textAlign = 'left';
    const tw = ctx.measureText(label).width + 16 * k;
    const ly = Math.max(56 * k, y - 30 * k);
    ctx.fillStyle = VIOLET;
    ctx.fillRect(x - 3 * k, ly, tw, 24 * k);
    ctx.fillStyle = '#0a0a0c';
    ctx.fillText(label, x + 5 * k, ly + 12 * k);
  }

  // Af: het groene "LIVE"-label in de adresbalk.
  if (bouw > 0.94) {
    ctx.globalAlpha = Math.min(1, (bouw - 0.94) / 0.03);
    ctx.fillStyle = 'rgba(57,255,158,0.14)';
    afgerond(ctx, b - 170 * k, 11 * k, 150 * k, 30 * k, 15 * k);
    ctx.fill();
    ctx.fillStyle = NEON;
    ctx.beginPath();
    ctx.arc(b - 150 * k, 26 * k, (5 + Math.sin(tijd * 4) * 1.5) * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 ${16 * k}px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('LIVE', b - 132 * k, 27 * k);
    ctx.globalAlpha = 1;
  }
}

function verloopNeon(ctx, x, y, b) {
  const g = ctx.createLinearGradient(x, y, x + b, y);
  g.addColorStop(0, NEON);
  g.addColorStop(1, CYAAN);
  return g;
}

function tekenBlok(ctx, soort, x, y, b, h, k, vul, tijd) {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  switch (soort) {
    case 'nav': {
      ctx.fillStyle = '#101317';
      ctx.fillRect(x, y, b, h);
      tekenLogo(ctx, x + 36 * k, y + 12 * k, 32 * k);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = `600 ${18 * k}px ${MONO}`;
      ctx.fillText('elleven.', x + 78 * k, y + 29 * k);
      ctx.fillStyle = '#3a414b';
      for (let i = 0; i < 5; i++) ctx.fillRect(x + (330 + i * 90) * k, y + 24 * k, 60 * k, 8 * k);
      ctx.fillStyle = verloopNeon(ctx, x + 850 * k, y, 130 * k);
      afgerond(ctx, x + 850 * k, y + 12 * k, 130 * k, 32 * k, 16 * k); ctx.fill();
      break;
    }
    case 'titel':
      ctx.fillStyle = verloopNeon(ctx, x, y, b);
      afgerond(ctx, x, y, b * vul + 1, h, 10 * k); ctx.fill();
      break;
    case 'titel2':
      ctx.fillStyle = '#f1f5f9';
      afgerond(ctx, x, y, b * vul + 1, h, 10 * k); ctx.fill();
      break;
    case 'tekst':
      ctx.fillStyle = '#4b5563';
      afgerond(ctx, x, y, b * vul + 1, h, 6 * k); ctx.fill();
      break;
    case 'knop':
      ctx.fillStyle = verloopNeon(ctx, x, y, b);
      afgerond(ctx, x, y, b, h, h / 2); ctx.fill();
      ctx.fillStyle = '#04110a';
      ctx.font = `700 ${16 * k}px ${MONO}`;
      ctx.fillText('Plan een kennismaking', x + 22 * k, y + h / 2);
      break;
    case 'logo':
      tekenLogo(ctx, x, y, b);
      break;
    case 'kaart':
    case 'prijs':
    case 'prijs-uit': {
      const uit = soort === 'prijs-uit';
      ctx.fillStyle = uit ? '#0f1f18' : '#14171c';
      afgerond(ctx, x, y, b, h, 22 * k); ctx.fill();
      ctx.strokeStyle = uit ? 'rgba(57,255,158,0.6)' : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2 * k; ctx.stroke();
      if (soort === 'kaart') {
        ctx.fillStyle = 'rgba(57,255,158,0.15)';
        afgerond(ctx, x + 24 * k, y + 24 * k, 44 * k, 44 * k, 12 * k); ctx.fill();
        ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x + 24 * k, y + 92 * k, 150 * k, 14 * k);
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(x + 24 * k, y + 122 * k, 220 * k, 9 * k);
        ctx.fillRect(x + 24 * k, y + 142 * k, 190 * k, 9 * k);
      } else {
        ctx.fillStyle = '#9aa4b1'; ctx.fillRect(x + 24 * k, y + 26 * k, 90 * k, 10 * k);
        ctx.fillStyle = '#f1f5f9'; ctx.fillRect(x + 24 * k, y + 52 * k, 120 * k, 30 * k);
        ctx.fillStyle = NEON;
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 24 * k, y + (108 + i * 24) * k, 10 * k, 10 * k);
        ctx.fillStyle = '#4b5563';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 44 * k, y + (108 + i * 24) * k, 170 * k, 9 * k);
      }
      break;
    }
    case 'tijdlijn': {
      ctx.fillStyle = '#f1f5f9';
      afgerond(ctx, x, y, b * vul + 1, h, 8 * k); ctx.fill();
      const ly = y + 190 * k;
      ctx.strokeStyle = 'rgba(57,255,158,0.5)'; ctx.lineWidth = 3 * k;
      ctx.beginPath(); ctx.moveTo(x + 60 * k, ly); ctx.lineTo(x + 840 * k, ly); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const px = x + (60 + i * 260) * k;
        ctx.fillStyle = '#0a0a0c'; ctx.beginPath(); ctx.arc(px, ly, 26 * k, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = NEON; ctx.stroke();
        ctx.fillStyle = NEON; ctx.font = `700 ${20 * k}px ${MONO}`; ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), px, ly + 1 * k);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4b5563'; ctx.fillRect(px - 60 * k, ly + 50 * k, 120 * k, 10 * k);
      }
      // Een pulsje dat over de tijdlijn loopt.
      const t = (tijd * 0.25) % 1;
      ctx.fillStyle = CYAAN;
      ctx.beginPath(); ctx.arc(x + (60 + t * 780) * k, ly, 6 * k, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'formulier': {
      ctx.fillStyle = '#14171c';
      afgerond(ctx, x, y, b, h, 22 * k); ctx.fill();
      const veld = (fx, fy, fb, fh) => {
        ctx.fillStyle = '#23272e';
        afgerond(ctx, x + fx * k, y + fy * k, fb * k, fh * k, 10 * k); ctx.fill();
      };
      ctx.fillStyle = '#9aa4b1';
      ctx.fillRect(x + 40 * k, y + 36 * k, 70 * k, 10 * k);
      ctx.fillRect(x + 470 * k, y + 36 * k, 70 * k, 10 * k);
      veld(40, 60, 400, 50); veld(470, 60, 400, 50);
      ctx.fillRect(x + 40 * k, y + 140 * k, 90 * k, 10 * k);
      veld(40, 164, 830, 130);
      // Iemand typt in het eerste veld.
      const n = Math.floor((tijd * 3) % 9);
      ctx.fillStyle = TEKST; ctx.font = `500 ${18 * k}px ${MONO}`;
      ctx.fillText('Uw naam'.slice(0, n), x + 58 * k, y + 86 * k);
      ctx.fillStyle = verloopNeon(ctx, x + 40 * k, y, 830 * k);
      afgerond(ctx, x + 40 * k, y + 320 * k, 830 * k, 54 * k, 27 * k); ctx.fill();
      break;
    }
    default:
      break;
  }
}

/** Het echte Elleven-logo (de donkere tegel met "11."), zoals bovenaan de site. */
function tekenLogo(ctx, x, y, maat) {
  const e = maat / 64;
  ctx.fillStyle = '#1c1c1e';
  afgerond(ctx, x, y, maat, maat, 15.36 * e); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = Math.max(1, e);
  ctx.stroke();
  const g = ctx.createLinearGradient(x, y, x + maat, y + maat);
  g.addColorStop(0, NEON);
  g.addColorStop(1, CYAAN);
  ctx.fillStyle = g;
  afgerond(ctx, x + 11.2 * e, y + 16.64 * e, 9.6 * e, 32 * e, 4.8 * e); ctx.fill();
  afgerond(ctx, x + 27.84 * e, y + 16.64 * e, 9.6 * e, 32 * e, 4.8 * e); ctx.fill();
  ctx.fillStyle = NEON;
  ctx.beginPath(); ctx.arc(x + 49.28 * e, y + 43.84 * e, 4.8 * e, 0, Math.PI * 2); ctx.fill();
}

/** Kleine textuur met één codeteken, voor de zwevende tekens. */
function tekenTextuur(teken, kleur) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = `700 34px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = kleur;
  ctx.shadowBlur = 14;
  ctx.fillStyle = kleur;
  ctx.fillText(teken, 64, 34);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function gloedTextuur() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

function willekeurig(min, max) { return min + Math.random() * (max - min); }

/* ================================================================== panelen */

/**
 * Een paneel: een dunne, afgeronde plaat (belicht, zodat hij echt diepte heeft)
 * met een scherm erop en een zachte gloed erachter.
 */
function maakPaneel(scherm, breedte, accent, gloed) {
  const hoogte = breedte * (scherm.h / scherm.b);
  const groep = new Group();
  const plaat = new Mesh(
    new RoundedBoxGeometry(breedte + 0.3, hoogte + 0.3, 0.22, 3, 0.16),
    new MeshStandardMaterial({ color: new Color('#161b22'), metalness: 0.55, roughness: 0.35 }),
  );
  plaat.position.z = -0.12;
  const scherm3d = new Mesh(
    new PlaneGeometry(breedte, hoogte),
    // Iets gedimd: de schermen zijn decor, de tekst van de site gaat voor.
    new MeshBasicMaterial({ map: scherm.textuur, color: new Color(0.78, 0.78, 0.78), toneMapped: false }),
  );
  scherm3d.position.z = 0.002;
  const halo = new Mesh(
    new PlaneGeometry(breedte * 1.9, hoogte * 2.1),
    new MeshBasicMaterial({
      map: gloed, color: new Color(accent), transparent: true, opacity: 0.3,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
  );
  halo.position.z = -0.6;
  groep.add(halo, plaat, scherm3d);
  groep.userData = { breedte, hoogte, scherm: scherm3d };
  return groep;
}

/* ======================================================================= start */

/**
 * Start de 3D-achtergrond.
 *
 * @param {object} opties
 * @param {() => void} opties.bijOpgeven  wordt aangeroepen als de scène het op een
 *        toestel niet trekt en zichzelf opruimt.
 * @param {boolean} [opties.forceer]      sla de prestatiecontrole over (testen).
 * @returns {{ stop: () => void }}
 */
export function startScene3D({ bijOpgeven, forceer = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'bg-3d';
  canvas.setAttribute('aria-hidden', 'true');

  const mobiel = () => window.innerWidth < 768;
  const klein = mobiel();
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  // Niet hoger dan 1.5 (telefoon 1.25): het verschil is nauwelijks te zien, maar
  // het scheelt veel pixels om te tekenen.
  let pixelPlafond = klein ? 1.25 : 1.25;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelPlafond));

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 20);

  // Licht voor de platen: wit van boven, neon en cyaan van opzij.
  scene.add(new AmbientLight(0x8090a0, 0.6));
  const hoofd = new DirectionalLight(0xffffff, 1.6);
  hoofd.position.set(6, 10, 12);
  scene.add(hoofd);
  const neonLicht = new PointLight(new Color(NEON), 60, 40, 1.4);
  neonLicht.position.set(-12, 4, 8);
  const cyaanLicht = new PointLight(new Color(CYAAN), 60, 40, 1.4);
  cyaanLicht.position.set(12, -5, 8);
  scene.add(neonLicht, cyaanLicht);

  const gloed = gloedTextuur();
  const resolutie = klein ? 640 : 1024;

  // De schermen.
  const browserScherm = maakScherm(resolutie, Math.round(resolutie * 0.68));
  const editorScherm = maakScherm(resolutie, Math.round(resolutie * 0.62));
  const bijScherm = maakScherm(resolutie, Math.round(resolutie * 0.5));
  const terminalScherm = maakScherm(resolutie, Math.round(resolutie * 0.42));

  const wereld = new Group();
  scene.add(wereld);
  const browser = maakPaneel(browserScherm, 11, NEON, gloed);
  const editor = maakPaneel(editorScherm, 8.6, CYAAN, gloed);
  const bijEditor = maakPaneel(bijScherm, 6.4, VIOLET, gloed);
  const terminal = maakPaneel(terminalScherm, 6.2, NEON, gloed);
  const panelen = [browser, editor, bijEditor, terminal];
  wereld.add(...panelen);

  // Lijnen met lichtpulsen van de editors naar de browser.
  const verbindingen = [];
  function maakVerbinding(van, naar, kleur) {
    const lijnGeo = new BufferGeometry();
    lijnGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(48 * 3), 3));
    const lijn = new Line(lijnGeo, new LineBasicMaterial({
      color: new Color(kleur), transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false,
    }));
    const pulsen = [0, 0.33, 0.66].map((fase) => {
      const p = new Sprite(new SpriteMaterial({
        map: gloed, color: new Color(kleur), transparent: true, blending: AdditiveBlending, depthWrite: false,
      }));
      p.scale.setScalar(0.7);
      p.userData.fase = fase;
      wereld.add(p);
      return p;
    });
    wereld.add(lijn);
    verbindingen.push({ van, naar, lijn, pulsen, curve: null });
  }
  maakVerbinding(editor, browser, CYAAN);
  maakVerbinding(bijEditor, browser, VIOLET);
  maakVerbinding(terminal, browser, NEON);

  function werkVerbindingBij(v) {
    // Van de zijkant van de editor naar de dichtstbijzijnde rand van de browser.
    v.van.updateMatrix();
    v.naar.updateMatrix();
    const rechts = v.van.position.x > v.naar.position.x;
    const a = new Vector3((rechts ? -1 : 1) * v.van.userData.breedte * 0.5, 0, 0).applyMatrix4(v.van.matrix);
    const b = new Vector3((rechts ? 1 : -1) * v.naar.userData.breedte * 0.5, -v.naar.userData.hoogte * 0.1, 0).applyMatrix4(v.naar.matrix);
    const midden = a.clone().lerp(b, 0.5);
    midden.z += 2.5;
    v.curve = new CatmullRomCurve3([a, midden, b]);
    const pos = v.lijn.geometry.attributes.position;
    for (let i = 0; i < 48; i++) {
      const p = v.curve.getPoint(i / 47);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    v.lijn.geometry.computeBoundingSphere();
  }

  // Zwevende codetekens.
  const tekens = ['</>', '{ }', '=>', '<div>', ';', '#', 'css', '( )', 'npm', '.js'];
  const kleuren = [NEON, CYAAN, VIOLET, TEKST];
  const textures = tekens.map((t, i) => tekenTextuur(t, kleuren[i % kleuren.length]));
  const zwevers = [];
  const aantalZwevers = klein ? 12 : 26;
  for (let i = 0; i < aantalZwevers; i++) {
    const s = new Sprite(new SpriteMaterial({ map: textures[i % textures.length], transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.set(1.6, 0.8, 1);
    s.userData = { leven: Math.random(), duur: willekeurig(7, 13), start: new Vector3(), eind: new Vector3(), boog: 2 };
    zwevers.push(s);
    wereld.add(s);
  }

  function nieuweZwever(z) {
    const d = z.userData;
    const bron = [editor, terminal, bijEditor][Math.floor(Math.random() * 3)];
    d.start.copy(bron.userData.basis || bron.position).add(new Vector3(willekeurig(-3, 3), willekeurig(-2, 2), willekeurig(0, 2)));
    d.eind.copy(browser.userData.basis || browser.position).add(new Vector3(willekeurig(-4, 4), willekeurig(-2.5, 2.5), willekeurig(0, 1.5)));
    d.boog = willekeurig(1, 3);
  }

  // Spookschermen: kleine, verre kopieën van de editor diep achterin. Ze kosten
  // niets extra (dezelfde textuur) maar geven de ruimte diepte.
  const spoken = [[-0.35, 0.62, -26, 0.5], [0.3, -0.5, -30, -0.45], [0.05, 0.85, -34, 0.2]].map(([fx, fy, z, ry]) => {
    const m = new Mesh(
      new PlaneGeometry(7, 7 * (editorScherm.h / editorScherm.b)),
      new MeshBasicMaterial({ map: editorScherm.textuur, transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }),
    );
    m.userData = { fx, fy, z, ry };
    m.rotation.y = ry;
    wereld.add(m);
    return m;
  });

  // Vliegende blokken: elk onderdeel dat in de browser verschijnt, vliegt eerst als
  // echt 3D-blok vanuit de editor naar zijn plek op de pagina en landt daar.
  const blokKleur = (soort) => (
    /titel$|knop/.test(soort) ? NEON : /titel2|tekst/.test(soort) ? '#e5e7eb'
      : /logo|nav/.test(soort) ? '#2a2f36' : soort === 'prijs-uit' ? NEON : /tijdlijn/.test(soort) ? CYAAN : '#1f262e'
  );
  const vliegers = Array.from({ length: klein ? 4 : 7 }, () => {
    const mat = new MeshStandardMaterial({ color: new Color('#1f262e'), metalness: 0.4, roughness: 0.3, transparent: true, opacity: 0 });
    const m = new Mesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.08), mat);
    const rand = new Mesh(
      new PlaneGeometry(1.08, 1.08),
      new MeshBasicMaterial({ color: new Color(CYAAN), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    rand.position.z = -0.55;
    m.add(rand);
    m.visible = false;
    m.userData = { actief: false, t: 0, van: new Vector3(), naar: new Vector3(), maat: new Vector3(), qVan: new Quaternion(), qNaar: new Quaternion(), rand };
    wereld.add(m);
    return m;
  });
  const tmpV = new Vector3();
  const tmpQ = new Quaternion();
  function lanceer(blok) {
    const vrij = vliegers.find((v) => !v.userData.actief);
    if (!vrij) return;
    const [, x0, y0, bw, bh, soort] = blok;
    const d = vrij.userData;
    const { breedte, hoogte } = browser.userData;
    const sc = browser.scale.x;
    // Plek op het browserscherm (raster 1024 × 696) → wereldcoördinaten.
    tmpV.set(((x0 + bw / 2) / 1024 - 0.5) * breedte, (0.5 - (y0 + bh / 2) / 696) * hoogte, 0.25);
    browser.updateMatrix();
    d.naar.copy(tmpV).applyMatrix4(browser.matrix);
    const bron = Math.random() < 0.6 ? editor : terminal;
    bron.updateMatrix();
    d.van.set(0, 0, 0.8).applyMatrix4(bron.matrix);
    d.maat.set(Math.max(0.25, (bw / 1024) * breedte * sc), Math.max(0.2, (bh / 696) * hoogte * sc), 0.35);
    d.qVan.setFromEuler(new Euler(willekeurig(-1.2, 1.2), willekeurig(-1.5, 1.5), willekeurig(-0.8, 0.8)));
    d.qNaar.copy(browser.quaternion);
    d.t = 0;
    d.actief = true;
    vrij.material.color.set(blokKleur(soort));
    vrij.material.emissive.set(/titel$|knop|prijs-uit|tijdlijn/.test(soort) ? blokKleur(soort) : '#000000');
    vrij.material.emissiveIntensity = 0.35;
    vrij.visible = true;
  }
  function werkVliegersBij(dt) {
    for (const v of vliegers) {
      const d = v.userData;
      if (!d.actief) continue;
      d.t += dt / 1.3;
      const t = Math.min(1, d.t);
      const e = 1 - Math.pow(1 - t, 3); // snel weg, zacht landen
      v.position.copy(d.van).lerp(d.naar, e);
      v.position.z += Math.sin(Math.PI * e) * 4.5; // boog naar de kijker toe
      v.position.y += Math.sin(Math.PI * e) * 1.2;
      tmpQ.copy(d.qVan).slerp(d.qNaar, e);
      v.quaternion.copy(tmpQ);
      const groei = 0.45 + 0.55 * e;
      v.scale.set(d.maat.x * groei, d.maat.y * groei, d.maat.z * (1 - 0.7 * e));
      const zicht = t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1;
      v.material.opacity = 0.95 * zicht;
      d.rand.material.opacity = 0.5 * zicht;
      if (d.t >= 1) { d.actief = false; v.visible = false; }
    }
  }
  let vorigeBouw = null;
  function controleerNieuweBlokken() {
    if (vorigeBouw === null) { vorigeBouw = bouw; return; }
    if (bouw > vorigeBouw) {
      for (const blok of BLOKKEN) if (vorigeBouw < blok[0] && bouw >= blok[0]) lanceer(blok);
    }
    vorigeBouw = bouw;
  }

  /* ----------------------------------------------------- lay-out ------- */

  function schik() {
    const b = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelPlafond));
    renderer.setSize(b, h, false);
    camera.aspect = b / h;
    camera.updateProjectionMatrix();
    const halveH = 20 * Math.tan((camera.fov * Math.PI) / 360);
    const halveB = halveH * camera.aspect;

    if (mobiel()) {
      // Telefoon: de browser bovenaan achter de hero, de editors en de terminal
      // aan de randen, schuin en verder weg, zodat de tekst leesbaar blijft.
      const s = (halveB * 2) / 11;
      browser.position.set(0, halveH * 0.45, -9);
      browser.rotation.set(0.1, 0, 0);
      browser.scale.setScalar(s * 1.15);
      editor.position.set(-halveB * 0.45, -halveH * 0.08, -8);
      editor.rotation.set(0, 0.6, 0);
      editor.scale.setScalar(s * 1.35);
      bijEditor.position.set(halveB * 0.5, -halveH * 0.55, -8);
      bijEditor.rotation.set(0, -0.6, 0);
      bijEditor.scale.setScalar(s * 1.35);
      terminal.position.set(-halveB * 0.25, -halveH * 0.92, -4);
      terminal.rotation.set(-0.1, 0.35, 0);
      terminal.scale.setScalar(s * 1.1);
    } else {
      // Desktop: browser rechts, editor links, de tweede editor en de terminal
      // onderaan. Op een smaller scherm schuift alles iets naar binnen.
      const r = Math.max(0.75, Math.min(1, halveB / 14));
      // Zo ver mogelijk naar de randen en sterk gedraaid: de tekst van de site staat
      // in het midden, de schermen kijken er vanaf de zijkanten naar binnen.
      browser.position.set(halveB * 0.6, halveH * 0.1, -3);
      browser.rotation.set(0.05, -0.62, 0.02);
      browser.scale.setScalar(r);
      editor.position.set(-halveB * 0.64, halveH * 0.32, -5);
      editor.rotation.set(0.08, 0.66, -0.02);
      editor.scale.setScalar(r);
      bijEditor.position.set(halveB * 0.64, -halveH * 0.7, -7);
      bijEditor.rotation.set(-0.1, -0.55, 0);
      bijEditor.scale.setScalar(r * 0.95);
      terminal.position.set(-halveB * 0.62, -halveH * 0.62, -2);
      terminal.rotation.set(-0.08, 0.6, 0);
      terminal.scale.setScalar(r * 0.95);
    }
    // Op een telefoon staat de tekst bovenop de schermen: daar nog wat donkerder.
    // Het leesvlak dimt het midden al; aan de randen mogen de schermen helder zijn.
    const dim = mobiel() ? 0.5 : 0.95;
    spoken.forEach((m) => {
      const u = m.userData;
      m.position.set(u.fx * halveB * 2.2, u.fy * halveH * 1.6, u.z);
      m.visible = !mobiel() || u.z > -32;
    });
    panelen.forEach((p) => {
      p.userData.basis = p.position.clone();
      p.userData.basisRot = p.rotation.clone();
      p.userData.scherm.material.color.setScalar(dim);
    });
    verbindingen.forEach(werkVerbindingBij);
    zwevers.forEach(nieuweZwever);
    meetPagina();
  }

  /* ------------------------------------------- scroll → bouwvoortgang -- */

  const SECTIES = Object.keys(CODE).filter((id) => document.getElementById(id));
  // De paginahoogte wordt alleen gemeten als er iets verandert, niet elk beeld:
  // een meting na de kantelende panelen (js/diepte.js) dwingt anders elk beeld
  // een volledige herberekening van de lay-out af.
  let maxScroll = 1;
  function meetPagina() {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }
  function doelBouw() {
    return Math.min(1, Math.max(0, window.scrollY / maxScroll));
  }
  function huidigeSectie() {
    const midden = window.innerHeight * 0.5;
    let gevonden = SECTIES[0] || 'hero';
    for (const id of SECTIES) {
      if (document.getElementById(id).getBoundingClientRect().top <= midden) gevonden = id;
    }
    return gevonden;
  }

  /* ------------------------------------------------------- aanwijzer ----- */

  const wijzer = { x: 0, y: 0 };
  const opMuis = (e) => {
    wijzer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    wijzer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('mousemove', opMuis, { passive: true });

  /* -------------------------------------------------------- de lus ------- */

  let vorige = performance.now();
  let tijd = 0;
  let lusId = null;
  let gestopt = false;
  let bouw = 0;
  let sinds = 0;
  let sectieTimer = 0;
  let sectie = 'hero';
  const zacht = { x: 0, y: 0 };

  // Typen in de hoofdeditor: de code van de sectie in beeld. Komt er een andere
  // sectie in beeld, dan typt de editor zijn stuk snel af, wacht even en begint
  // dan aan de code van de nieuwe sectie.
  const typ = { sectie: null, getypt: 0, wacht: 0 };
  const bij = { index: 0, getypt: 0, wacht: 0 };

  function werkTypenBij(dt) {
    sectieTimer -= dt;
    if (sectieTimer <= 0) { sectie = huidigeSectie(); sectieTimer = 0.25; }
    if (typ.sectie === null) typ.sectie = sectie;
    const code = CODE[typ.sectie][1];
    if (typ.getypt < code.length) {
      typ.getypt = Math.min(code.length, typ.getypt + dt * TYPSNELHEID * (sectie !== typ.sectie ? 4 : 1));
    } else if (sectie !== typ.sectie) {
      typ.wacht += dt;
      if (typ.wacht > 0.5) { typ.sectie = sectie; typ.getypt = 0; typ.wacht = 0; }
    }
    const bc = BIJCODE[bij.index][1];
    if (bij.getypt < bc.length) bij.getypt = Math.min(bc.length, bij.getypt + dt * TYPSNELHEID * 0.8);
    else {
      bij.wacht += dt;
      if (bij.wacht > 2.5) { bij.index = (bij.index + 1) % BIJCODE.length; bij.getypt = 0; bij.wacht = 0; }
    }
  }

  // Elk scherm wordt alleen hertekend als er op dat scherm iets veranderd is, en
  // per beeld gaat er hooguit één scherm naar de videokaart: vier grote texturen
  // tegelijk uploaden gaf zichtbare haperingen.
  const laatst = { browser: '', editor: '', bij: '', terminal: '' };
  let beurt = 0;
  function tekenSchermen(alles = false) {
    const cursor = Math.floor(tijd * 2) % 2 === 0;
    const taken = [
      ['browser', `${Math.round(bouw * 500)}|${Math.floor(tijd * 8)}`, () => tekenBrowser(browserScherm, bouw, tijd), browserScherm],
      ['editor', `${typ.sectie}|${Math.floor(typ.getypt)}|${cursor}`, () => {
        const [naam, code] = CODE[typ.sectie];
        tekenEditor(editorScherm, naam, code, Math.floor(typ.getypt), cursor, CYAAN);
      }, editorScherm],
      ['bij', `${bij.index}|${Math.floor(bij.getypt)}|${cursor}`, () => {
        const [bnaam, bcode] = BIJCODE[bij.index];
        tekenEditor(bijScherm, bnaam, bcode, Math.floor(bij.getypt), !cursor, VIOLET);
      }, bijScherm],
      ['terminal', `${TERMINAL.filter(([v]) => bouw >= v).length}|${cursor}`, () => tekenTerminal(terminalScherm, bouw, cursor), terminalScherm],
    ];
    for (let i = 0; i < taken.length; i++) {
      const [naam, sleutel, teken, scherm] = taken[(beurt + i) % taken.length];
      if (laatst[naam] === sleutel) continue;
      laatst[naam] = sleutel;
      teken();
      scherm.textuur.needsUpdate = true;
      if (!alles) { beurt = (beurt + i + 1) % taken.length; return; }
    }
  }

  // Prestatiecontrole: na het opstarten de beeldtijd meten. Te traag → eerst
  // lichter maken, en als dat niet volstaat de 3D opgeven (de gewone
  // sterrenachtergrond draait al). Gemeten in tijd: binnen ~5 s beslist.
  const meting = { tijd: 0, beelden: 0, fase: 0, wacht: 1.2 };
  function controleer(dt) {
    if (forceer || meting.fase > 1 || document.hidden) return;
    if (meting.wacht > 0) { meting.wacht -= dt; return; }
    meting.tijd += dt;
    meting.beelden++;
    if (meting.tijd < 2) return;
    const gemiddeld = meting.tijd / meting.beelden;
    meting.tijd = 0;
    meting.beelden = 0;
    meting.wacht = 0.6;
    if (meting.fase === 0) {
      if (gemiddeld > 0.034) {
        // Onder ~30 beelden per seconde: minder pixels en minder zwevers.
        pixelPlafond = 1;
        zwevers.forEach((z, i) => { z.visible = i % 2 === 0; });
        schik();
        meting.fase = 1;
      } else {
        meting.fase = 2;
      }
    } else if (meting.fase === 1) {
      if (gemiddeld > 0.05) {
        console.warn('[elleven] 3D-achtergrond te zwaar voor dit toestel — alleen de gewone achtergrond.');
        stop();
        if (typeof bijOpgeven === 'function') bijOpgeven();
        return;
      }
      meting.fase = 2;
    }
  }

  function beeld(nu) {
    lusId = requestAnimationFrame(beeld);
    // Het tijdstempel van requestAnimationFrame kan net vóór `vorige` liggen: nooit
    // een negatieve stap (dat gaf een fout in de pulsen bij het opstarten).
    const dt = Math.max(0, Math.min(0.1, (nu - vorige) / 1000));
    vorige = nu;
    tijd += dt;

    bouw += (doelBouw() - bouw) * (1 - Math.exp(-dt * 2.5));

    // Muis (of op een aanraakscherm een rustige deining) → lichte parallax.
    const smal = mobiel();
    const tx = smal ? Math.sin(tijd * 0.25) * 0.4 : wijzer.x;
    const ty = smal ? Math.cos(tijd * 0.2) * 0.3 : wijzer.y;
    zacht.x += (tx - zacht.x) * (1 - Math.exp(-dt * 2));
    zacht.y += (ty - zacht.y) * (1 - Math.exp(-dt * 2));
    camera.position.set(zacht.x * 2.6, -zacht.y * 1.6 - (bouw - 0.5) * 1.6, 20);
    camera.lookAt(0, -(bouw - 0.5) * 1.0, -4);
    // De hele werkplaats draait mee met het scrollen en kantelt licht met de muis:
    // zo zie je de panelen van een andere kant en voel je de diepte.
    wereld.rotation.y = (bouw - 0.5) * 0.5 + zacht.x * 0.06;
    wereld.rotation.x = zacht.y * 0.04 + Math.sin(bouw * Math.PI * 2) * 0.03;

    // Panelen zweven en wiegen elk op hun eigen ritme.
    panelen.forEach((p, i) => {
      const u = p.userData;
      p.position.y = u.basis.y + Math.sin(tijd * 0.5 + i * 1.7) * 0.25;
      p.rotation.y = u.basisRot.y + Math.sin(tijd * 0.32 + i) * 0.07;
      p.rotation.x = u.basisRot.x + Math.cos(tijd * 0.27 + i * 2) * 0.04;
    });
    spoken.forEach((m, i) => { m.rotation.y = m.userData.ry + Math.sin(tijd * 0.2 + i) * 0.15; });

    controleerNieuweBlokken();
    werkVliegersBij(dt);

    // Pulsen over de verbindingen.
    verbindingen.forEach((v, i) => {
      v.pulsen.forEach((p) => {
        const t = (tijd * 0.28 + p.userData.fase + i * 0.17) % 1;
        p.position.copy(v.curve.getPointAt(t));
        p.material.opacity = Math.sin(Math.PI * t) * 0.95;
      });
    });

    // Zwevende tekens: van een editor naar de browser, in een boog, en opnieuw.
    zwevers.forEach((z) => {
      if (!z.visible) return;
      const d = z.userData;
      d.leven += dt / d.duur;
      if (d.leven >= 1) { d.leven = 0; nieuweZwever(z); }
      const t = d.leven;
      z.position.copy(d.start).lerp(d.eind, t);
      z.position.y += Math.sin(Math.PI * t) * d.boog;
      z.material.opacity = Math.sin(Math.PI * t) * 0.75;
    });

    werkTypenBij(dt);
    sinds += dt;
    // Op een telefoon minder vaak hertekenen: elke textuur-upload kost tijd.
    if (sinds >= (smal ? VERVERS * 0.8 : VERVERS * 0.5)) { sinds = 0; tekenSchermen(); }

    renderer.render(scene, camera);
    controleer(dt);
  }

  /* ------------------------------------------------- opstarten/opruimen -- */

  let resizeTimer = null;
  let laatsteMaat = { b: window.innerWidth, h: window.innerHeight };
  const opResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const b = window.innerWidth, h = window.innerHeight;
      // Op een telefoon verandert de hoogte bij elke keer dat de adresbalk in- of
      // uitschuift: dan niets opnieuw opbouwen, de CSS rekt het canvas mee.
      if (b === laatsteMaat.b && Math.abs(h - laatsteMaat.h) < 160) { meetPagina(); return; }
      laatsteMaat = { b, h };
      schik();
    }, 150);
  };
  const opZichtbaarheid = () => {
    if (gestopt) return;
    if (document.hidden) {
      if (lusId) cancelAnimationFrame(lusId);
      lusId = null;
    } else if (lusId === null) {
      vorige = performance.now();
      lusId = requestAnimationFrame(beeld);
    }
  };

  function stop() {
    if (gestopt) return;
    gestopt = true;
    if (lusId) cancelAnimationFrame(lusId);
    window.removeEventListener('resize', opResize);
    window.removeEventListener('mousemove', opMuis);
    document.removeEventListener('visibilitychange', opZichtbaarheid);
    if (waarnemer) waarnemer.disconnect();
    leesvlak.remove();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mat) => {
        if (mat.map) mat.map.dispose();
        mat.dispose();
      });
    });
    gloed.dispose();
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    canvas.remove();
    document.documentElement.classList.remove('drie-d');
  }

  window.addEventListener('resize', opResize);
  document.addEventListener('visibilitychange', opZichtbaarheid);
  // De pagina wordt nog hoger terwijl lettertypes en afbeeldingen binnenkomen.
  const waarnemer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => meetPagina()) : null;
  if (waarnemer) waarnemer.observe(document.body);

  // Vóór de aurora-laag plaatsen: die mengt met mix-blend-mode: screen over de
  // 3D heen en geeft zo dezelfde nevels als voorheen.
  const auroraLaag = document.querySelector('.aurora');
  const anker = (auroraLaag && auroraLaag.parentElement) || document.body.firstChild;
  document.body.insertBefore(canvas, anker);
  // Leesvlak: een donkere waas tussen de 3D en de inhoud, het donkerst in het
  // midden waar de tekst staat. De sterren (js/background.js) liggen erboven.
  const leesvlak = document.createElement('div');
  leesvlak.className = 'bg-3d-leesvlak';
  leesvlak.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(leesvlak, anker);

  schik();
  sectie = huidigeSectie();
  typ.sectie = sectie;
  bouw = doelBouw();
  tekenSchermen(true);
  document.documentElement.classList.add('drie-d');
  lusId = requestAnimationFrame(beeld);
  requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.add('klaar')));

  return { stop };
}
