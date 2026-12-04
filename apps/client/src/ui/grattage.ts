// Ticket à gratter pris en main : le joueur gratte une couche argentée à la souris
// ou au doigt. Le résultat est déjà décidé par le serveur ; gratter ne fait que le
// dévoiler, case par case, au rythme du joueur.
import { $, attendre, echapper, etat } from '../etat.ts';
import { bip } from '../sons.ts';

/** Part d'une case à gratter pour qu'elle se dévoile entièrement. */
const SEUIL_CASE = 0.45;
/** Rayon du trait de la pièce, en pixels CSS. */
const RAYON = 20;

const LIGNES = [[0, 1, 2], [3, 4, 5], [6, 7, 8]];

/**
 * Affiche le ticket en grand et attend que le joueur l'ait gratté en entier.
 * `devoiler(i)` est appelé à chaque case découverte (mise à jour du ticket 3D).
 */
export function gratterTicket(grille: readonly string[], devoiler: (i: number) => void): Promise<void> {
  const ecran = $('#ticket');
  ecran.innerHTML = `<div class="carte-ticket">
      <div class="entete-ticket"><b>MÉGA GRATTE</b><span>3 identiques sur une ligne = jackpot</span></div>
      <div class="zone-grattage">
        <div class="cases">${grille.map((c) => `<span class="case v-${echapper(c)}">${echapper(c)}</span>`).join('')}</div>
        <canvas aria-hidden="true"></canvas>
        <i class="piece-grattoir" aria-hidden="true"></i>
      </div>
      <p class="consigne">Gratte avec la souris ou le doigt !</p>
      <button type="button" class="principal tout-gratter">Tout gratter</button>
    </div>`;
  ecran.hidden = false;

  const zone = ecran.querySelector<HTMLElement>('.zone-grattage')!;
  const canvas = zone.querySelector('canvas')!;
  const piece = zone.querySelector<HTMLElement>('.piece-grattoir')!;
  const cases = [...zone.querySelectorAll<HTMLElement>('.case')];
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  // Mesures sans transformation : la carte entre avec un zoom (animation CSS).
  const l = zone.offsetWidth;
  const h = zone.offsetHeight;
  canvas.width = Math.round(l * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);
  peindreCouche(ctx, l, h);

  // Rectangle de chaque case dans le repère du canvas (pixels CSS ; la grille couvre toute la zone).
  const rects = cases.map((c) => ({ x: c.offsetLeft, y: c.offsetTop, l: c.offsetWidth, h: c.offsetHeight }));
  const vues = grille.map(() => false);

  return new Promise<void>((fini) => {
    let dernier: { x: number; y: number } | null = null;
    let sonAvant = 0;
    let verifPrevue = false;

    const devoilerCase = (i: number) => {
      if (vues[i]) return;
      vues[i] = true;
      const r = rects[i]!;
      ctx.clearRect(r.x - 2, r.y - 2, r.l + 4, r.h + 4);
      cases[i]!.classList.add('vue');
      cases[i]!.classList.remove('tension');
      devoiler(i);
      bip(700 + vues.filter(Boolean).length * 60, 0.05, 'triangle');
      tension();
      if (vues.every(Boolean)) terminer();
    };

    // Deux symboles identiques visibles sur une ligne : la dernière case brille.
    const tension = () => {
      for (const ligne of LIGNES) {
        const visibles = ligne.filter((i) => vues[i]);
        const cachee = ligne.find((i) => !vues[i]);
        if (visibles.length === 2 && cachee !== undefined && grille[visibles[0]!] === grille[visibles[1]!]) {
          if (!cases[cachee]!.classList.contains('tension')) {
            cases[cachee]!.classList.add('tension');
            bip(1200, 0.08, 'sine', 0.04);
          }
        }
      }
    };

    // Part grattée de chaque case : on compte les pixels devenus transparents.
    const verifier = () => {
      verifPrevue = false;
      rects.forEach((r, i) => {
        if (vues[i]) return;
        const donnees = ctx.getImageData(r.x * dpr, r.y * dpr, Math.max(1, r.l * dpr), Math.max(1, r.h * dpr)).data;
        let transparents = 0;
        let total = 0;
        for (let k = 3; k < donnees.length; k += 4 * 16) { total++; if (donnees[k]! < 40) transparents++; }
        if (transparents / total >= SEUIL_CASE) devoilerCase(i);
      });
    };

    const gratter = (x: number, y: number) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineWidth = RAYON * 2;
      ctx.beginPath();
      ctx.moveTo(dernier?.x ?? x, dernier?.y ?? y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      dernier = { x, y };
      const t = performance.now();
      if (t - sonAvant > 45) { sonAvant = t; bip(180 + Math.random() * 260, 0.03, 'sawtooth', 0.012); }
      if (!verifPrevue) { verifPrevue = true; requestAnimationFrame(verifier); }
    };

    const position = (e: PointerEvent) => {
      const r = zone.getBoundingClientRect();
      return { x: ((e.clientX - r.left) * l) / r.width, y: ((e.clientY - r.top) * h) / r.height };
    };
    let appuye = false;
    canvas.addEventListener('pointerdown', (e) => {
      appuye = true;
      dernier = null;
      canvas.setPointerCapture(e.pointerId);
      const p = position(e);
      gratter(p.x, p.y);
      piece.classList.add('appuyee');
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = position(e);
      piece.style.transform = `translate(${p.x}px, ${p.y}px)`;
      piece.classList.add('visible');
      if (appuye) gratter(p.x, p.y);
    });
    const relacher = () => { appuye = false; dernier = null; piece.classList.remove('appuyee'); };
    canvas.addEventListener('pointerup', relacher);
    canvas.addEventListener('pointercancel', relacher);
    canvas.addEventListener('pointerleave', () => piece.classList.remove('visible'));

    // Clavier, lecteur d'écran ou joueur pressé : les cases se dévoilent une à une.
    const bouton = ecran.querySelector<HTMLButtonElement>('.tout-gratter')!;
    bouton.addEventListener('click', async () => {
      bouton.disabled = true;
      for (let i = 0; i < grille.length; i++) {
        if (vues[i]) continue;
        devoilerCase(i);
        await attendre(140);
      }
    });
    bouton.focus({ preventScroll: true });

    let termine = false;
    const terminer = () => {
      if (termine) return;
      termine = true;
      bouton.disabled = true;
      ctx.clearRect(0, 0, l, h);
      // Ligne gagnante mise en valeur avant de laisser place au résultat.
      for (const ligne of LIGNES) {
        if (ligne.every((i) => grille[i] === grille[ligne[0]!])) ligne.forEach((i) => cases[i]!.classList.add('gagnante'));
      }
      setTimeout(() => {
        ecran.hidden = true;
        ecran.innerHTML = '';
        fini();
      }, etat.calme ? 400 : 900);
    };
  });
}

/** Couche argentée façon ticket de loterie, avec motif et invitation à gratter. */
function peindreCouche(ctx: CanvasRenderingContext2D, l: number, h: number): void {
  const degrade = ctx.createLinearGradient(0, 0, l, h);
  degrade.addColorStop(0, '#9a9a9a');
  degrade.addColorStop(0.35, '#e6e6e6');
  degrade.addColorStop(0.5, '#bdbdbd');
  degrade.addColorStop(0.7, '#efefef');
  degrade.addColorStop(1, '#8f8f8f');
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, l, h);
  // Grain métallique.
  for (let i = 0; i < (l * h) / 40; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff22' : '#00000018';
    ctx.fillRect(Math.random() * l, Math.random() * h, 1.5, 1.5);
  }
  // Motif de pièces et invitation.
  ctx.fillStyle = '#7a6a3a55';
  ctx.font = `700 ${Math.round(h / 10)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let y = h / 6; y < h; y += h / 3) for (let x = l / 6; x < l; x += l / 3) ctx.fillText('★', x, y);
  ctx.fillStyle = '#5b4a1fcc';
  ctx.font = `800 ${Math.round(h / 9)}px Georgia, serif`;
  ctx.fillText('GRATTEZ ICI', l / 2, h / 2);
}
