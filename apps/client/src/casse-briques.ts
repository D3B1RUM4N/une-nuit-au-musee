// Casse-briques « Casse-mémoire » (défi Casse-site) : les briques sont des tableaux
// du musée ; en les cassant, des souvenirs tombent. Sans effet sur la partie.
import type { Rarete, Souvenir } from '@musee/shared';
import { api } from './api.ts';
import { $, RARETE_COULEUR } from './etat.ts';

type Titre = Pick<Souvenir, 'titre' | 'rarete'>;
interface Brique { x: number; y: number; l: number; h: number; s: Titre; vivante: boolean }
interface Chute { x: number; y: number; s: Titre }
interface Particule { x: number; y: number; vx: number; vy: number; vie: number; c: string }

const canvas = $<HTMLCanvasElement>('#jeu');
const g = canvas.getContext('2d')!;
const W = canvas.width;
const H = canvas.height;
const couleur = (r: Rarete) => `#${RARETE_COULEUR[r].toString(16).padStart(6, '0')}`;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sans le catalogue, on joue quand même, sans titres.
const souvenirs: Titre[] = await api.souvenirs().catch(() => []);

const COL = 10;
const RANG = 5;
const BL = W / COL;
const BH = 26;
const HAUT = 60;
let briques: Brique[] = [];
let chutes: Chute[] = [];
let particules: Particule[] = [];
const raquette = { x: 0, l: 120 };
const balle = { x: 0, y: 0, vx: 0, vy: 0, r: 7 };
let score = 0;
let vies = 3;
let lancee = false;
let fini = false;

function nouvelleManche(): void {
  briques = [];
  for (let r = 0; r < RANG; r++) {
    for (let c = 0; c < COL; c++) {
      const s: Titre = souvenirs[(r * COL + c) % souvenirs.length] ?? { titre: '?', rarete: 'commun' };
      briques.push({ x: c * BL + 3, y: HAUT + r * (BH + 6), l: BL - 6, h: BH, s, vivante: true });
    }
  }
  chutes = [];
  particules = [];
}

function replacer(): void {
  raquette.x = W / 2 - 60;
  Object.assign(balle, { x: W / 2, y: H - 46, vx: 3.2, vy: -4.2 });
  lancee = false;
}

function compteurs(): void {
  $('#score').textContent = String(score);
  $('#vies').textContent = String(vies);
}

function lancer(): void {
  if (fini) {
    score = 0;
    vies = 3;
    fini = false;
    compteurs();
    nouvelleManche();
    replacer();
    return;
  }
  lancee = true;
}

const touches = new Set<string>();
function suivre(e: PointerEvent): void {
  const rect = canvas.getBoundingClientRect();
  raquette.x = ((e.clientX - rect.left) / rect.width) * W - raquette.l / 2;
}
addEventListener('pointermove', suivre);
addEventListener('pointerdown', suivre);
addEventListener('keydown', (e) => {
  touches.add(e.key);
  if (e.key === ' ') { lancer(); e.preventDefault(); }
});
addEventListener('keyup', (e) => touches.delete(e.key));
canvas.addEventListener('click', lancer);

function maj(): void {
  if (touches.has('ArrowLeft')) raquette.x -= 9;
  if (touches.has('ArrowRight')) raquette.x += 9;
  raquette.x = Math.max(0, Math.min(W - raquette.l, raquette.x));
  if (!lancee) { balle.x = raquette.x + raquette.l / 2; return; }

  balle.x += balle.vx;
  balle.y += balle.vy;
  if (balle.x < balle.r || balle.x > W - balle.r) balle.vx = -balle.vx;
  if (balle.y < balle.r) balle.vy = -balle.vy;
  // Raquette : l'angle dépend de l'endroit touché.
  if (balle.y > H - 40 && balle.y < H - 24 && balle.x > raquette.x && balle.x < raquette.x + raquette.l && balle.vy > 0) {
    const t = (balle.x - (raquette.x + raquette.l / 2)) / (raquette.l / 2);
    const v = Math.hypot(balle.vx, balle.vy) * 1.01;
    balle.vx = v * Math.sin(t * 1.1);
    balle.vy = -v * Math.cos(t * 1.1);
  }
  if (balle.y > H + 20) {
    vies--;
    compteurs();
    if (vies <= 0) fini = true;
    else replacer();
  }
  for (const b of briques) {
    if (!b.vivante || balle.x < b.x || balle.x > b.x + b.l || balle.y < b.y || balle.y > b.y + b.h) continue;
    b.vivante = false;
    balle.vy = -balle.vy;
    chutes.push({ x: b.x + b.l / 2, y: b.y + b.h, s: b.s });
    if (!calme) {
      for (let i = 0; i < 14; i++) particules.push({ x: balle.x, y: balle.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, vie: 30, c: couleur(b.s.rarete) });
    }
    break;
  }
  for (const c of chutes) c.y += 2.2;
  chutes = chutes.filter((c) => {
    if (c.y > H - 40 && c.y < H - 20 && c.x > raquette.x && c.x < raquette.x + raquette.l) {
      score++;
      compteurs();
      return false;
    }
    return c.y < H;
  });
  for (const p of particules) { p.x += p.vx; p.y += p.vy; p.vie--; }
  particules = particules.filter((p) => p.vie > 0);
  if (briques.every((b) => !b.vivante)) { nouvelleManche(); replacer(); }
}

function dessiner(): void {
  g.fillStyle = '#0f3b2c';
  g.fillRect(0, 0, W, H);
  g.font = '10px system-ui';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const b of briques) {
    if (!b.vivante) continue;
    g.fillStyle = '#14100e';
    g.fillRect(b.x, b.y, b.l, b.h);
    g.strokeStyle = couleur(b.s.rarete);
    g.lineWidth = 2;
    g.strokeRect(b.x, b.y, b.l, b.h);
    g.fillStyle = '#ddd';
    g.fillText(b.s.titre.slice(0, 14), b.x + b.l / 2, b.y + b.h / 2);
  }
  for (const c of chutes) {
    g.fillStyle = couleur(c.s.rarete);
    g.fillRect(c.x - 9, c.y - 11, 18, 22);
    g.fillStyle = '#fff';
    g.fillText('★', c.x, c.y);
  }
  for (const p of particules) {
    g.fillStyle = p.c;
    g.globalAlpha = p.vie / 30;
    g.fillRect(p.x, p.y, 3, 3);
  }
  g.globalAlpha = 1;
  g.shadowColor = '#c9a24b';
  g.shadowBlur = calme ? 0 : 6;
  g.fillStyle = '#c9a24b';
  g.fillRect(raquette.x, H - 34, raquette.l, 10);
  g.fillStyle = '#f4eee0';
  g.beginPath();
  g.arc(balle.x, balle.y, balle.r, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  if (!lancee || fini) {
    g.fillStyle = '#fff';
    g.font = 'bold 22px system-ui';
    g.fillText(fini ? `Fin : ${score} souvenir(s) rattrapé(s). Clic pour rejouer.` : 'Clic ou espace pour lancer', W / 2, H / 2 + 60);
  }
}

nouvelleManche();
replacer();
(function boucle() {
  if (!fini) maj();
  dessiner();
  requestAnimationFrame(boucle);
})();

// Échap ramène au musée, comme le bouton.
addEventListener('keydown', (e) => { if (e.key === 'Escape') location.assign('/?retour'); });
