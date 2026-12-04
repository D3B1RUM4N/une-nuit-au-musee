// Casse-mémoire intégré au musée : les briques sont TES souvenirs. Chaque brique
// cassée est détruite pour de bon côté serveur, et rachetée à moitié prix en
// neurones. Le serveur fait foi : une brique ne disparaît que s'il confirme.
import type { Rarete, ResultatDestruction, Souvenir } from '@musee/shared';
import { api } from '../api.ts';
import { $, RARETE_COULEUR, etat } from '../etat.ts';
import { bip } from '../sons.ts';

interface Brique { x: number; y: number; l: number; h: number; s: Souvenir; etat: 'vivante' | 'attente' | 'cassee' }
interface Eclat { x: number; y: number; vx: number; vy: number; rot: number; vr: number; vie: number; c: string; t: number }
interface Bulle { x: number; y: number; texte: string; vie: number; c: string }

const W = 900;
const H = 600;
const couleur = (r: Rarete) => `#${RARETE_COULEUR[r].toString(16).padStart(6, '0')}`;

export interface ActionsCasse {
  /** Un souvenir vient d'être détruit par le serveur. */
  detruit: (r: ResultatDestruction) => void;
  /** Le joueur quitte le casse-mémoire. */
  quitter: () => void;
}

export function ouvrirCasseMemoire(actions: ActionsCasse): void {
  const p = etat.partie;
  if (!p) return;
  const ecran = $('#casse-memoire');
  ecran.innerHTML = `<div class="casse-tete">
      <h2>Casse-mémoire</h2>
      <span>Cassés : <b id="cm-casses">0</b></span><span>Rachat : <b id="cm-gain">+0</b> neurones</span><span>Balles : <b id="cm-vies">3</b></span>
      <button type="button" id="cm-quitter">Quitter</button>
    </div>
    <canvas id="cm-jeu" width="${W}" height="${H}" aria-label="Casse-briques : tes souvenirs sont les briques"></canvas>
    <p class="casse-aide">Souris, doigt ou flèches pour la raquette · clic ou espace pour lancer · Échap pour quitter</p>`;
  ecran.hidden = false;
  const canvas = $<HTMLCanvasElement>('#cm-jeu');
  const g = canvas.getContext('2d')!;
  const calme = etat.calme;

  // Images des souvenirs (servies par notre serveur).
  const images = new Map<string, HTMLImageElement>();
  const possedes = etat.catalogue.filter((s) => p.musee.includes(s.id));
  for (const s of possedes) {
    const img = new Image();
    img.src = `/${s.image}`;
    images.set(s.id, img);
  }
  const pret = (img?: HTMLImageElement) => img && img.complete && img.naturalWidth > 0;

  // Une brique par souvenir possédé, en rangées centrées.
  const col = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(possedes.length * 2))));
  const bl = Math.floor((W - 40) / col);
  const bh = Math.min(70, Math.floor(260 / Math.ceil(possedes.length / col)));
  const briques: Brique[] = possedes.map((s, i) => {
    const r = Math.floor(i / col);
    const dansRang = Math.min(col, possedes.length - r * col);
    const x0 = (W - dansRang * bl) / 2;
    return { x: x0 + (i % col) * bl + 4, y: 70 + r * (bh + 8), l: bl - 8, h: bh, s, etat: 'vivante' };
  });

  let eclats: Eclat[] = [];
  let bulles: Bulle[] = [];
  const trainee: { x: number; y: number }[] = [];
  const raquette = { x: W / 2 - 65, l: 130 };
  const balle = { x: 0, y: 0, vx: 0, vy: 0, r: 8 };
  let vies = 3;
  let casses = 0;
  let gain = 0;
  let lancee = false;
  let fini = false;
  let ouvert = true;

  const compteurs = () => {
    $('#cm-casses').textContent = String(casses);
    $('#cm-gain').textContent = `+${gain}`;
    $('#cm-vies').textContent = String(vies);
  };
  const replacer = () => {
    Object.assign(balle, { x: raquette.x + raquette.l / 2, y: H - 50, vx: 3.4, vy: -4.6 });
    lancee = false;
  };
  const vivantes = () => briques.filter((b) => b.etat !== 'cassee');
  const lancer = () => { if (!fini) lancee = true; };

  /** Le serveur détruit le souvenir ; la brique ne vole en éclats qu'à sa confirmation. */
  async function casser(b: Brique): Promise<void> {
    b.etat = 'attente';
    try {
      const r = await api.detruire(p!.id, b.s.id);
      b.etat = 'cassee';
      casses++;
      gain += r.gain;
      compteurs();
      bip(180, 0.12, 'sawtooth', 0.05);
      bip(880, 0.08, 'triangle', 0.04);
      const c = couleur(b.s.rarete);
      if (!calme) {
        for (let i = 0; i < 18; i++) {
          eclats.push({ x: b.x + Math.random() * b.l, y: b.y + Math.random() * b.h, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 5,
            rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, vie: 60, c, t: 6 + Math.random() * 10 });
        }
      }
      bulles.push({ x: b.x + b.l / 2, y: b.y + b.h / 2, texte: `${b.s.titre.slice(0, 26)} : +${r.gain}`, vie: 90, c });
      actions.detruit(r);
      if (!vivantes().length) fini = true;
    } catch {
      b.etat = 'vivante';
    }
  }

  // Commandes : souris, doigt, flèches, espace.
  const touches = new Set<string>();
  const suivre = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    raquette.x = ((e.clientX - rect.left) / rect.width) * W - raquette.l / 2;
  };
  const clavier = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopImmediatePropagation(); fermer(); return; }
    touches.add(e.key);
    if (e.key === ' ') { lancer(); e.preventDefault(); }
  };
  const relache = (e: KeyboardEvent) => touches.delete(e.key);
  canvas.addEventListener('pointermove', suivre);
  canvas.addEventListener('pointerdown', (e) => { suivre(e); lancer(); });
  addEventListener('keydown', clavier, true);
  addEventListener('keyup', relache);
  $('#cm-quitter').addEventListener('click', () => fermer());

  function fermer(): void {
    if (!ouvert) return;
    ouvert = false;
    removeEventListener('keydown', clavier, true);
    removeEventListener('keyup', relache);
    ecran.hidden = true;
    ecran.innerHTML = '';
    actions.quitter();
  }

  function maj(): void {
    if (touches.has('ArrowLeft')) raquette.x -= 10;
    if (touches.has('ArrowRight')) raquette.x += 10;
    raquette.x = Math.max(0, Math.min(W - raquette.l, raquette.x));
    for (const e of eclats) { e.x += e.vx; e.y += e.vy; e.vy += 0.25; e.rot += e.vr; e.vie--; }
    eclats = eclats.filter((e) => e.vie > 0);
    for (const b of bulles) { b.y -= 0.7; b.vie--; }
    bulles = bulles.filter((b) => b.vie > 0);
    if (fini) return;
    if (!lancee) { balle.x = raquette.x + raquette.l / 2; balle.y = H - 50; return; }
    balle.x += balle.vx;
    balle.y += balle.vy;
    if (balle.x < balle.r || balle.x > W - balle.r) { balle.vx = -balle.vx; balle.x = Math.max(balle.r, Math.min(W - balle.r, balle.x)); }
    if (balle.y < balle.r) { balle.vy = Math.abs(balle.vy); }
    if (balle.y > H - 44 && balle.y < H - 26 && balle.x > raquette.x - 4 && balle.x < raquette.x + raquette.l + 4 && balle.vy > 0) {
      const t = (balle.x - (raquette.x + raquette.l / 2)) / (raquette.l / 2);
      const v = Math.min(11, Math.hypot(balle.vx, balle.vy) * 1.02);
      balle.vx = v * Math.sin(t * 1.1);
      balle.vy = -v * Math.cos(t * 1.1);
      bip(440, 0.03, 'square', 0.02);
    }
    if (balle.y > H + 20) {
      vies--;
      compteurs();
      if (vies <= 0) fini = true;
      else replacer();
    }
    for (const b of briques) {
      if (b.etat !== 'vivante' || balle.x < b.x - balle.r || balle.x > b.x + b.l + balle.r || balle.y < b.y - balle.r || balle.y > b.y + b.h + balle.r) continue;
      balle.vy = -balle.vy;
      void casser(b);
      break;
    }
    if (!calme) {
      trainee.push({ x: balle.x, y: balle.y });
      if (trainee.length > 10) trainee.shift();
    }
  }

  function dessiner(): void {
    const d = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.7);
    d.addColorStop(0, '#2a1418');
    d.addColorStop(1, '#0b0708');
    g.fillStyle = d;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#c9a24b66';
    g.lineWidth = 2;
    g.strokeRect(8, 8, W - 16, H - 16);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const b of briques) {
      if (b.etat === 'cassee') continue;
      const c = couleur(b.s.rarete);
      g.globalAlpha = b.etat === 'attente' ? 0.5 : 1;
      g.fillStyle = '#14100e';
      g.beginPath(); g.roundRect(b.x, b.y, b.l, b.h, 5); g.fill();
      g.strokeStyle = c; g.lineWidth = 3; g.stroke();
      const img = images.get(b.s.id);
      const cote = b.h - 8;
      if (pret(img)) g.drawImage(img!, b.x + 4, b.y + 4, cote, cote);
      g.fillStyle = '#efe6d2';
      g.font = '600 12px system-ui';
      g.textAlign = 'left';
      const titre = b.s.titre;
      const l = b.l - cote - 14;
      g.fillText(titre.length > 22 ? `${titre.slice(0, 21)}…` : titre, b.x + cote + 10, b.y + b.h / 2 - 8, l);
      g.fillStyle = c;
      g.font = 'bold 12px system-ui';
      g.fillText(`+${Math.floor(b.s.valeur / 2)}`, b.x + cote + 10, b.y + b.h / 2 + 10, l);
      g.textAlign = 'center';
    }
    g.globalAlpha = 1;
    // Éclats de la carte détruite : morceaux qui tournent et retombent.
    for (const e of eclats) {
      g.save();
      g.globalAlpha = Math.min(1, e.vie / 30);
      g.translate(e.x, e.y);
      g.rotate(e.rot);
      g.fillStyle = e.c;
      g.fillRect(-e.t / 2, -e.t / 3, e.t, e.t / 1.5);
      g.restore();
    }
    for (const b of bulles) {
      g.globalAlpha = Math.min(1, b.vie / 30);
      g.fillStyle = b.c;
      g.font = 'bold 16px system-ui';
      g.fillText(b.texte, Math.max(150, Math.min(W - 150, b.x)), b.y);
    }
    trainee.forEach((t, i) => {
      g.globalAlpha = (i / trainee.length) * 0.35;
      g.fillStyle = '#ffe7a8';
      g.beginPath(); g.arc(t.x, t.y, balle.r * (i / trainee.length), 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
    const r = g.createLinearGradient(0, H - 40, 0, H - 26);
    r.addColorStop(0, '#fff1c6'); r.addColorStop(0.5, '#c9a24b'); r.addColorStop(1, '#7a5c24');
    g.fillStyle = r;
    g.beginPath(); g.roundRect(raquette.x, H - 40, raquette.l, 13, 6); g.fill();
    if (!fini) {
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(balle.x, balle.y, balle.r, 0, Math.PI * 2); g.fill();
    }
    if (!lancee || fini) {
      const lignes = fini
        ? [vivantes().length ? `Plus de balles. ${casses} souvenir${casses > 1 ? 's' : ''} détruit${casses > 1 ? 's' : ''} pour ${gain} neurones.` : 'Ton musée est vide. Il ne reste que des neurones.', 'Ils ne reviendront pas. Clique sur Quitter.']
        : ['Chaque brique est un de TES souvenirs.', 'Cassée, elle est détruite pour toujours, rachetée à moitié prix.', 'Clic ou espace pour lancer.'];
      g.fillStyle = '#000c';
      g.beginPath(); g.roundRect(W / 2 - 330, H / 2 + 20, 660, 26 + lignes.length * 28, 10); g.fill();
      g.strokeStyle = '#c9a24b'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#ecd9a0';
      g.font = 'bold 19px system-ui';
      lignes.forEach((t, i) => g.fillText(t, W / 2, H / 2 + 46 + i * 28));
    }
  }

  compteurs();
  replacer();
  (function boucle() {
    if (!ouvert) return;
    maj();
    dessiner();
    requestAnimationFrame(boucle);
  })();
  if (!possedes.length) fini = true;
  $<HTMLButtonElement>('#cm-quitter').focus();
}
