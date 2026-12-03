// Casse-briques « Casse-mémoire » (défi Casse-site) : les briques sont des tableaux
// du musée ; en les cassant, des souvenirs tombent. Sans effet sur la partie.
const canvas = document.querySelector('#jeu');
const g = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const COULEURS = { commun: '#9aa4b2', rare: '#3d8bff', epique: '#b04dff', legendaire: '#ffb300' };
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

let souvenirs = [];
try { souvenirs = await (await fetch('/souvenirs', { headers: { accept: 'application/json' } })).json(); } catch { /* jeu sans titres */ }

const COL = 10, RANG = 5, BL = W / COL, BH = 26, HAUT = 60;
let briques, balle, raquette, chutes, particules, score = 0, vies = 3, lancee = false, fini = false;

function nouvelleManche() {
  briques = [];
  for (let r = 0; r < RANG; r++) for (let c = 0; c < COL; c++) {
    const s = souvenirs.length ? souvenirs[(r * COL + c) % souvenirs.length] : { titre: '?', rarete: 'commun' };
    briques.push({ x: c * BL + 3, y: HAUT + r * (BH + 6), l: BL - 6, h: BH, s, vivante: true });
  }
  chutes = []; particules = [];
}
function replacer() {
  raquette = { x: W / 2 - 60, l: 120 };
  balle = { x: W / 2, y: H - 46, vx: 3.2, vy: -4.2, r: 7 };
  lancee = false;
}
nouvelleManche(); replacer();

addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  raquette.x = ((e.clientX - rect.left) / rect.width) * W - raquette.l / 2;
});
const touches = {};
addEventListener('keydown', (e) => { touches[e.key] = true; if (e.key === ' ') { lancer(); e.preventDefault(); } });
addEventListener('keyup', (e) => { touches[e.key] = false; });
canvas.addEventListener('click', lancer);
function lancer() {
  if (fini) { score = 0; vies = 3; fini = false; nouvelleManche(); replacer(); return; }
  lancee = true;
}

function maj() {
  if (touches.ArrowLeft) raquette.x -= 9;
  if (touches.ArrowRight) raquette.x += 9;
  raquette.x = Math.max(0, Math.min(W - raquette.l, raquette.x));
  if (!lancee) { balle.x = raquette.x + raquette.l / 2; return; }

  balle.x += balle.vx; balle.y += balle.vy;
  if (balle.x < balle.r || balle.x > W - balle.r) balle.vx = -balle.vx;
  if (balle.y < balle.r) balle.vy = -balle.vy;
  // Raquette : l'angle dépend de l'endroit touché.
  if (balle.y > H - 40 && balle.y < H - 24 && balle.x > raquette.x && balle.x < raquette.x + raquette.l && balle.vy > 0) {
    const t = (balle.x - (raquette.x + raquette.l / 2)) / (raquette.l / 2);
    const v = Math.hypot(balle.vx, balle.vy) * 1.01;
    balle.vx = v * Math.sin(t * 1.1); balle.vy = -v * Math.cos(t * 1.1);
  }
  if (balle.y > H + 20) {
    vies--; document.querySelector('#vies').textContent = vies;
    if (vies <= 0) fini = true; else replacer();
  }
  for (const b of briques) {
    if (!b.vivante || balle.x < b.x || balle.x > b.x + b.l || balle.y < b.y || balle.y > b.y + b.h) continue;
    b.vivante = false; balle.vy = -balle.vy;
    chutes.push({ x: b.x + b.l / 2, y: b.y + b.h, s: b.s });
    if (!calme) for (let i = 0; i < 14; i++) particules.push({ x: balle.x, y: balle.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, vie: 30, c: COULEURS[b.s.rarete] });
    break;
  }
  for (const c of chutes) c.y += 2.2;
  chutes = chutes.filter((c) => {
    if (c.y > H - 40 && c.y < H - 20 && c.x > raquette.x && c.x < raquette.x + raquette.l) {
      score++; document.querySelector('#score').textContent = score; return false;
    }
    return c.y < H;
  });
  for (const p of particules) { p.x += p.vx; p.y += p.vy; p.vie--; }
  particules = particules.filter((p) => p.vie > 0);
  if (briques.every((b) => !b.vivante)) { nouvelleManche(); replacer(); }
}

function dessiner() {
  g.fillStyle = '#0b0718'; g.fillRect(0, 0, W, H);
  g.font = '10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const b of briques) {
    if (!b.vivante) continue;
    g.fillStyle = '#1a1030'; g.fillRect(b.x, b.y, b.l, b.h);
    g.strokeStyle = COULEURS[b.s.rarete]; g.lineWidth = 2; g.strokeRect(b.x, b.y, b.l, b.h);
    g.fillStyle = '#ddd'; g.fillText(b.s.titre.slice(0, 14), b.x + b.l / 2, b.y + b.h / 2);
  }
  for (const c of chutes) {
    g.fillStyle = COULEURS[c.s.rarete]; g.fillRect(c.x - 9, c.y - 11, 18, 22);
    g.fillStyle = '#fff'; g.fillText('★', c.x, c.y);
  }
  for (const p of particules) { g.fillStyle = p.c; g.globalAlpha = p.vie / 30; g.fillRect(p.x, p.y, 3, 3); }
  g.globalAlpha = 1;
  g.shadowColor = '#ff2bd6'; g.shadowBlur = calme ? 0 : 14;
  g.fillStyle = '#ff2bd6'; g.fillRect(raquette.x, H - 34, raquette.l, 10);
  g.fillStyle = '#22e6ff'; g.beginPath(); g.arc(balle.x, balle.y, balle.r, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0;
  if (!lancee || fini) {
    g.fillStyle = '#fff'; g.font = 'bold 22px system-ui';
    g.fillText(fini ? `Fin : ${score} souvenir(s) rattrapé(s). Clic pour rejouer.` : 'Clic ou espace pour lancer', W / 2, H / 2 + 60);
  }
}

(function boucle() { if (!fini) maj(); dessiner(); requestAnimationFrame(boucle); })();
