// Casse-briques « Casse-mémoire » (défi Casse-site) : les briques sont des tableaux
// du musée ; en les cassant, des souvenirs tombent. Sans effet sur la partie.
import type { Rarete, Souvenir } from '@musee/shared';
import { api } from './api.ts';
import { $, RARETE_COULEUR } from './etat.ts';

type Titre = Pick<Souvenir, 'titre' | 'rarete'> & { image?: string | undefined; id?: string };
interface Brique { x: number; y: number; l: number; h: number; s: Titre; vivante: boolean }
interface Chute { x: number; y: number; s: Titre; t: number }
interface Bulle { x: number; y: number; texte: string; vie: number; c: string }
interface Particule { x: number; y: number; vx: number; vy: number; vie: number; c: string }

const canvas = $<HTMLCanvasElement>('#jeu');
const g = canvas.getContext('2d')!;
const W = canvas.width;
const H = canvas.height;
const couleur = (r: Rarete) => `#${RARETE_COULEUR[r].toString(16).padStart(6, '0')}`;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sans le catalogue, on joue quand même, sans titres.
const souvenirs: Titre[] = await api.souvenirs().catch(() => []);
// Vignettes des souvenirs, chargées depuis notre serveur.
const images = new Map<string, HTMLImageElement>();
for (const s of souvenirs) {
  if (!s.image) continue;
  const img = new Image();
  img.src = `/${s.image}`;
  images.set(s.titre, img);
}
const pret = (img?: HTMLImageElement) => img && img.complete && img.naturalWidth > 0;

/** Fond pré-dessiné : tapis de feutre, losanges discrets, liseré doré. */
const fond = document.createElement('canvas');
fond.width = W;
fond.height = H;
{
  const f = fond.getContext('2d')!;
  const d = f.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.7);
  d.addColorStop(0, '#17573f');
  d.addColorStop(1, '#082419');
  f.fillStyle = d;
  f.fillRect(0, 0, W, H);
  f.strokeStyle = '#ffffff0d';
  f.lineWidth = 1;
  for (let i = -H; i < W; i += 40) {
    f.beginPath(); f.moveTo(i, 0); f.lineTo(i + H, H); f.stroke();
    f.beginPath(); f.moveTo(i + H, 0); f.lineTo(i, H); f.stroke();
  }
  f.strokeStyle = '#c9a24b88';
  f.lineWidth = 2;
  f.strokeRect(10, 10, W - 20, H - 20);
  f.font = 'italic 34px Didot, "Bodoni 72", Georgia, serif';
  f.fillStyle = '#c9a24b22';
  f.textAlign = 'center';
  f.fillText('Casse-mémoire', W / 2, H / 2 + 40);
}
let bulles: Bulle[] = [];
const trainee: { x: number; y: number }[] = [];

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
    chutes.push({ x: b.x + b.l / 2, y: b.y + b.h, s: b.s, t: 0 });
    if (!calme) {
      for (let i = 0; i < 14; i++) particules.push({ x: balle.x, y: balle.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, vie: 30, c: couleur(b.s.rarete) });
    }
    break;
  }
  for (const c of chutes) { c.y += 2.2; c.t++; }
  chutes = chutes.filter((c) => {
    if (c.y > H - 40 && c.y < H - 20 && c.x > raquette.x - 10 && c.x < raquette.x + raquette.l + 10) {
      score++;
      compteurs();
      bulles.push({ x: c.x, y: H - 50, texte: `+ ${c.s.titre}`, vie: 70, c: couleur(c.s.rarete) });
      vitrine(c.s);
      return false;
    }
    return c.y < H;
  });
  for (const p of particules) { p.x += p.vx; p.y += p.vy; p.vie--; }
  particules = particules.filter((p) => p.vie > 0);
  for (const b of bulles) { b.y -= 0.8; b.vie--; }
  bulles = bulles.filter((b) => b.vie > 0);
  trainee.push({ x: balle.x, y: balle.y });
  if (trainee.length > 10) trainee.shift();
  if (briques.every((b) => !b.vivante)) { nouvelleManche(); replacer(); }
}

/** Rectangle arrondi (chemin seulement). */
function arrondi(x: number, y: number, l: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, l, h, r);
}

/** Vitrine sous le jeu : les souvenirs rattrapés s'y alignent. */
function vitrine(s: Titre): void {
  const liste = document.querySelector('#vitrine');
  if (!liste || liste.children.length >= 24) return;
  const el = document.createElement('span');
  el.className = `mini r-bord-${s.rarete}`;
  el.title = s.titre;
  const img = images.get(s.titre);
  if (img) el.append(img.cloneNode());
  liste.prepend(el);
}

function dessiner(): void {
  g.drawImage(fond, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const b of briques) {
    if (!b.vivante) continue;
    const c = couleur(b.s.rarete);
    arrondi(b.x, b.y, b.l, b.h, 4);
    const d = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    d.addColorStop(0, '#2a211c');
    d.addColorStop(1, '#120e0c');
    g.fillStyle = d;
    g.fill();
    g.strokeStyle = c;
    g.lineWidth = 2;
    g.stroke();
    const img = images.get(b.s.titre);
    if (pret(img)) g.drawImage(img!, b.x + 3, b.y + 3, b.h - 6, b.h - 6);
    g.fillStyle = '#efe6d2';
    g.font = '600 9.5px system-ui';
    g.fillText(b.s.titre.slice(0, 11), b.x + b.l / 2 + 10, b.y + b.h / 2, b.l - b.h - 4);
  }
  // Souvenirs qui tombent : petites cartes qui tournent sur elles-mêmes.
  for (const c of chutes) {
    const sx = Math.cos(c.t * 0.12);
    g.save();
    g.translate(c.x, c.y);
    g.scale(Math.abs(sx) < 0.08 ? 0.08 : sx, 1);
    g.shadowColor = couleur(c.s.rarete);
    g.shadowBlur = calme ? 0 : 12;
    arrondi(-15, -19, 30, 38, 4);
    g.fillStyle = sx > 0 ? '#14100e' : '#3a2915';
    g.fill();
    g.strokeStyle = couleur(c.s.rarete);
    g.lineWidth = 2;
    g.stroke();
    const img = images.get(c.s.titre);
    if (sx > 0 && pret(img)) g.drawImage(img!, -12, -16, 24, 32);
    else { g.fillStyle = '#c9a24b'; g.font = 'bold 16px Georgia'; g.fillText('?', 0, 1); }
    g.restore();
  }
  for (const p of particules) {
    g.fillStyle = p.c;
    g.globalAlpha = p.vie / 30;
    g.fillRect(p.x, p.y, 3, 3);
  }
  for (const b of bulles) {
    g.globalAlpha = Math.min(1, b.vie / 30);
    g.fillStyle = b.c;
    g.font = 'bold 15px system-ui';
    g.fillText(b.texte.slice(0, 34), Math.max(120, Math.min(W - 120, b.x)), b.y);
  }
  // Traînée de la balle.
  if (!calme) trainee.forEach((p, i) => {
    g.globalAlpha = (i / trainee.length) * 0.35;
    g.fillStyle = '#ffe7a8';
    g.beginPath();
    g.arc(p.x, p.y, balle.r * (i / trainee.length), 0, Math.PI * 2);
    g.fill();
  });
  g.globalAlpha = 1;
  // Raquette en laiton.
  g.shadowColor = '#ffc457';
  g.shadowBlur = calme ? 0 : 14;
  const r = g.createLinearGradient(0, H - 36, 0, H - 22);
  r.addColorStop(0, '#fff1c6');
  r.addColorStop(0.5, '#c9a24b');
  r.addColorStop(1, '#7a5c24');
  g.fillStyle = r;
  arrondi(raquette.x, H - 35, raquette.l, 12, 6);
  g.fill();
  const bl = g.createRadialGradient(balle.x - 2, balle.y - 2, 1, balle.x, balle.y, balle.r);
  bl.addColorStop(0, '#ffffff');
  bl.addColorStop(1, '#d9cfb8');
  g.fillStyle = bl;
  g.beginPath();
  g.arc(balle.x, balle.y, balle.r, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  if (!lancee || fini) {
    g.fillStyle = '#000a';
    arrondi(W / 2 - 230, H / 2 + 28, 460, 64, 10);
    g.fill();
    g.strokeStyle = '#c9a24b';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#ecd9a0';
    g.font = 'bold 21px system-ui';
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
