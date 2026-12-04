// Dessine une illustration SVG par souvenir dans data/images/ (créations originales,
// sans ressource tierce). Usage : pnpm illustrer
// Style « objet de musée » : l'objet seul, cerné d'un trait sombre, sous un projecteur,
// avec son ombre au sol. Pas de légende plaquée : seul le texte qui fait partie de
// l'objet (un ticket, un écran) est écrit.
// Un fichier qui porte déjà ce nom est réécrit ; pour remplacer un dessin par une
// autre image, déposer le fichier et changer le champ `image` dans souvenirs.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Categorie } from '@musee/shared';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';

// ---------- Palette et primitives ----------
const TRAIT = '#1b1310';
const IVOIRE = '#f4eee0', OR = '#d6a73a', OR_CLAIR = '#f0d27a', ROUGE = '#c83a4a', BLEU = '#3f6fb5', BLEU_CLAIR = '#8fb3e0',
  VERT = '#4f9a6e', GRIS = '#9aa0a8', GRIS_CLAIR = '#d5d8dc', BRUN = '#8a5a35', ROSE = '#e88aa8', NOIR = '#24201e', ORANGE = '#e0782f';

const trait = (e = 6) => `stroke="${TRAIT}" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round"`;
/** Forme pleine cernée. */
const F = (d: string, c: string, e = 6) => `<path d="${d}" fill="${c}" ${trait(e)}/>`;
/** Forme pleine sans trait (ombres, reflets, détails). */
const P = (d: string, c: string) => `<path d="${d}" fill="${c}"/>`;
/** Trait seul. */
const L = (d: string, c = TRAIT, e = 6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"/>`;
const C = (x: number, y: number, r: number, c: string, e = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${trait(e)}/>`;
const Cp = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const E = (x: number, y: number, rx: number, ry: number, c: string, rot = 0, e = 6) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${c}" ${trait(e)}/>`;
const R = (x: number, y: number, l: number, h: number, c: string, rx = 10, e = 6) =>
  `<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${rx}" fill="${c}" ${trait(e)}/>`;
const Rp = (x: number, y: number, l: number, h: number, c: string, rx = 0) => `<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${rx}" fill="${c}"/>`;
const T = (x: number, y: number, texte: string, c = TRAIT, taille = 40, graisse = 800, police = 'DejaVu Sans, Arial, sans-serif') =>
  `<text x="${x}" y="${y}" fill="${c}" font-family="${police}" font-weight="${graisse}" font-size="${taille}" text-anchor="middle">${texte}</text>`;
const MAIN = 'Comic Sans MS, Segoe Print, DejaVu Sans, cursive';
/** Reflet blanc translucide et ombre propre, posés sur une forme. */
const reflet = (d: string) => P(d, '#ffffff55');
const ombre = (d: string) => P(d, '#00000030');
const serie = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const etoile5 = (x: number, y: number, r: number, c: string, e = 4) => {
  const pts = serie(10, (i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; });
  return F(`${pts}Z`, c, e);
};
const scintille = (x: number, y: number, k = 1, c = '#fff6d8') => P(`M${x} ${y - 14 * k}L${x + 3 * k} ${y - 3 * k}L${x + 14 * k} ${y}L${x + 3 * k} ${y + 3 * k}L${x} ${y + 14 * k}L${x - 3 * k} ${y + 3 * k}L${x - 14 * k} ${y}L${x - 3 * k} ${y - 3 * k}Z`, c);
const note = (x: number, y: number, c = IVOIRE) => E(x, y, 13, 10, c, -20, 4) + L(`M${x + 11} ${y - 4}v-44l18 8`, c, 5);

// ---------- Un dessin par souvenir (zone utile : 512 × 500, sol vers y = 420) ----------
const DESSINS: Record<string, string> = {
  // Communs
  'souvenir-2026-euro-bulgare':
    E(256, 236, 150, 150, '#a9adb3') + E(256, 236, 150, 150, GRIS_CLAIR) + E(256, 236, 100, 100, OR) +
    serie(12, (i) => etoile5(256 + 125 * Math.cos((i * Math.PI) / 6), 236 + 125 * Math.sin((i * Math.PI) / 6), 9, OR_CLAIR, 3)) +
    F('M196 270q10 -40 50 -44q30 -4 44 -26l14 6q-6 18 -20 28l10 34h-12l-10 -26q-20 8 -40 6l-16 26h-12l10 -30Z', '#b8862a', 4) + C(244, 196, 12, '#b8862a', 4) + L('M244 208v24M232 222l24 -6', '#7a5a1a', 5) +
    reflet('M170 150q50 -50 120 -40q-80 10 -110 60Z'),
  'souvenir-2026-wikipedia-25-ans':
    R(146, 290, 220, 110, '#f6efe0', 18) + R(176, 220, 160, 76, '#f9e2b8', 14) + P('M146 320q27 20 55 0t55 0t55 0t55 0v-12H146Z', ROSE) + P('M176 244q20 14 40 0t40 0t40 0t40 0v-10H176Z', ROSE) +
    C(256, 350, 30, '#ffffff', 4) + L('M226 350h60M256 320v60M236 330q20 10 40 0M236 370q20 -10 40 0', GRIS, 3) +
    R(244, 150, 24, 72, BLEU_CLAIR, 6, 5) + L('M244 170l24 -10M244 192l24 -10', '#ffffff', 4) + P('M256 104q22 26 0 42q-22 -16 0 -42Z', ORANGE) + P('M256 118q10 14 0 24q-10 -10 0 -24Z', OR_CLAIR) +
    L('M318 222v-80', TRAIT, 4) + F('M318 142h96v34h-96Z', '#ffffff', 4) + T(366, 166, '[réf. ?]', '#3355aa', 20, 700),
  'souvenir-2026-pizza-nuit-info':
    F('M70 400l40 -110h300l40 110Z', '#c49a6c') + P('M120 300h272l30 90H90Z', '#d9b688') +
    F('M256 380L150 190q106 -50 212 0Z', '#f2c14e') + F('M150 190q106 -50 212 0l-10 22q-96 -44 -192 0Z', '#c9813a') +
    C(230, 240, 18, ROUGE, 4) + C(290, 250, 16, ROUGE, 4) + C(258, 310, 15, ROUGE, 4) + P('M200 268q8 30 -6 46', '#f7d97a') + P('M318 284q6 22 -8 34', '#f7d97a') +
    P('M214 286l12 -6 4 12Z', VERT) + P('M286 220l10 -8 4 12Z', VERT),
  'souvenir-2026-ski-alpinisme-milan-cortina':
    P('M40 420L190 190L270 300L330 230L472 420Z', '#4a5a6e') + P('M190 190l30 46 -16 -6 -14 14 -16 -12 -14 4Z', IVOIRE) + P('M330 230l24 36 -14 -4 -12 10 -14 -14Z', IVOIRE) +
    F('M150 410L330 92q18 -20 30 -4L190 420Z', '#e8e2d6', 5) + F('M168 392L326 112l14 8L184 398Z', ROUGE, 4) + L('M180 370l20 8M200 334l20 8M220 298l20 8M240 262l20 8M260 226l20 8M280 190l20 8', '#8a2430', 3) +
    F('M300 420L400 120q14 -20 26 0L332 420Z', '#e8e2d6', 5),
  'souvenir-2026-eclipse-12-aout':
    Cp(256, 150, 96, '#f0d27a33') + serie(16, (i) => `<path d="M256 62v-22" transform="rotate(${i * 22.5} 256 150)" stroke="${OR_CLAIR}" stroke-width="6" stroke-linecap="round"/>`) +
    Cp(256, 150, 74, OR_CLAIR) + C(256, 150, 68, NOIR, 4) +
    F('M80 300h352v24q0 60 -60 60h-60l-26 -30h-60l-26 30h-60q-60 0 -60 -60Z', IVOIRE) + F('M110 312h120v40q-6 30 -40 30h-40q-40 0 -40 -30Z', NOIR, 5) + F('M282 312h120v40q0 30 -40 30h-40q-34 0 -40 -30Z', NOIR, 5) +
    reflet('M124 320h40l-26 30h-14Z') + reflet('M296 320h40l-26 30h-14Z'),
  'souvenir-2027-chaussette-gps':
    F('M200 90h110v190l70 50q36 30 4 70q-30 30 -70 8l-110 -70q-26 -18 -26 -50V90Z', '#8f5f8e') + P('M200 120h110v24H200ZM200 170h110v24H200Z', '#c7a0c6') + F('M200 90h110v20H200Z', '#6e436d', 5) +
    C(262, 300, 24, OR, 5) + Cp(262, 300, 8, ROUGE) + L('M300 260a50 50 0 0 1 0 80M320 240a80 80 0 0 1 0 120', OR_CLAIR, 6),
  'souvenir-2027-eclipse-louxor':
    F('M110 420l20 -260 14 -20 14 20 20 260Z', '#d9b06a') + L('M124 200h40M120 260h48', '#a97b3a', 4) +
    R(234, 96, 40, 30, GRIS, 6, 5) + C(254, 270, 140, GRIS_CLAIR) + C(254, 270, 118, '#fbf6ea', 5) +
    Cp(254, 270, 70, OR_CLAIR) + Cp(272, 262, 68, NOIR) + serie(12, (i) => `<path d="M254 160v14" transform="rotate(${i * 30} 254 270)" stroke="${TRAIT}" stroke-width="5" stroke-linecap="round"/>`) +
    L('M254 270L320 210', ROUGE, 6) + Cp(254, 270, 8, TRAIT) + reflet('M160 210q40 -60 110 -70q-70 30 -100 80Z'),
  'souvenir-2031-captcha-inverse':
    R(64, 140, 384, 200, '#fbfbfb', 14) + Rp(64, 140, 384, 40, '#e9edf2', 0) + L('M64 180h384', TRAIT, 4) + Cp(90, 160, 7, ROUGE) + Cp(112, 160, 7, OR) + Cp(134, 160, 7, VERT) +
    R(100, 220, 64, 64, '#ffffff', 8, 5) + L('M112 252l16 18 26 -36', VERT, 9) + T(306, 262, 'Je suis un robot', TRAIT, 26, 700) +
    F('M330 300l0 90 22 -22 16 34 14 -6 -16 -34h32Z', '#ffffff', 5),
  'souvenir-2035-retraite-123456':
    F('M140 420V200a116 116 0 0 1 232 0V420Z', '#8a847e') + P('M160 420V204a96 96 0 0 1 192 0V420Z', '#9b958f') + T(256, 210, 'R.I.P.', '#3a3430', 30, 700) +
    T(256, 290, '123456', '#2a2522', 56, 900) + T(256, 336, '2005 – 2035', '#3a3430', 24, 600) +
    F('M110 420h292v14H110Z', '#5b8a4a', 4) + C(170, 400, 14, ROUGE, 4) + C(196, 406, 12, OR, 4) + C(330, 402, 13, ROSE, 4) + L('M170 414v10M196 418v8M330 415v9', VERT, 4),
  'souvenir-2029-pigeon-cle-usb':
    F('M130 270q20 -90 120 -100q60 -6 96 40l60 -10 -40 34q10 50 -30 86q-60 50 -160 20q-40 -14 -46 -70Z', '#a3a9b4') + F('M200 250q60 -40 130 -10q-40 40 -130 10Z', '#7d8593', 5) +
    C(360, 200, 30, '#a3a9b4') + P('M340 206q20 20 40 6v14q-20 10 -40 -6Z', '#6aa38a') + Cp(368, 192, 6, TRAIT) + F('M388 200l26 8 -26 8Z', OR, 4) +
    L('M230 350v40l-14 12M260 350v40l14 12', '#c86a5a', 7) + R(262, 372, 46, 22, '#3b6fd0', 4, 4) + Rp(306, 378, 12, 10, GRIS_CLAIR) +
    L('M70 230h40M60 270h50M74 310h36', '#ffffff88', 5),
  'souvenir-2029-tiroir-a-cables':
    F('M90 230h332l-30 170H120Z', '#b07a48') + P('M110 246h292l-24 140H134Z', '#8a5a35') + F('M70 210h372v40H70Z', '#c48a54') + R(226, 222, 60, 16, '#e8d9b8', 6, 4) +
    L('M140 230q30 -90 80 -40t70 -30q40 -40 90 20', NOIR, 9) + L('M160 240q40 -60 100 -20q60 30 110 -30', '#ffffff', 8) + L('M130 236q10 -60 60 -50', ROUGE, 8) +
    R(372, 166, 34, 24, GRIS_CLAIR, 4, 4) + L('M380 166v-12M398 166v-12', OR, 4) + R(176, 152, 30, 22, NOIR, 4, 4),
  'souvenir-2030-mixtape-cassette':
    R(86, 140, 340, 220, '#2e2a2a', 16) + R(116, 166, 280, 110, '#f4eee0', 6, 4) + Rp(116, 166, 280, 26, ROUGE) + T(256, 230, 'pour toi', '#3355aa', 34, 700, MAIN) +
    R(170, 290, 172, 46, '#1a1716', 20, 4) + C(206, 313, 16, '#d8d0c0', 4) + C(306, 313, 16, '#d8d0c0', 4) + Cp(206, 313, 6, TRAIT) + Cp(306, 313, 6, TRAIT) +
    L('M230 360q20 50 60 40', '#4a3020', 4) + F('M290 386l100 -60 12 18 -100 60Z', OR, 4) + F('M392 326l14 -8 12 18 -14 8Z', ROSE, 4),
  'souvenir-2027-sifflet-annonce-var':
    L('M120 120q-40 120 60 170', ROUGE, 10) + L('M150 110q-20 110 60 170', ROUGE, 10) +
    F('M190 260q0 -70 80 -70h120v60H320q-6 80 -70 80q-60 0 -60 -70Z', '#d8dde3') + reflet('M210 240q10 -36 60 -38h110v14H270q-40 0 -56 30Z') + C(262, 262, 20, '#9aa3ad', 5) +
    R(380, 190, 24, 60, '#b9c0c8', 6, 5) + C(196, 280, 14, '#b9c0c8', 5) + L('M420 160l30 -20M430 210h36M420 260l30 20', IVOIRE, 6),
  'souvenir-2034-baskets-centenaire-marathon':
    F('M80 340q10 -70 70 -80l60 -50q30 -20 60 10l40 40q60 10 110 30q30 14 30 50H80Z', '#f4eee0') + F('M70 360q0 -24 20 -24h330q20 0 20 24v14H70Z', '#e0782f') +
    P('M210 210l30 30 -14 10 -30 -30ZM236 196l30 30 -14 10 -30 -30Z', '#ffffff') + L('M200 230l40 -20M214 250l40 -20M228 270l40 -20', BLEU, 5) + P('M300 300q60 6 120 30v10q-60 -24 -120 -26Z', '#4f78ad') +
    R(330, 120, 120, 90, '#ffffff', 6, 5) + T(390, 182, '100', TRAIT, 46, 900) + Cp(342, 132, 4, GRIS) + Cp(438, 132, 4, GRIS),
  'souvenir-2031-dernier-ticket-de-caisse':
    F('M150 70h212v330l-18 -14 -18 14 -18 -14 -18 14 -18 -14 -18 14 -18 -14 -18 14 -18 -14 -18 14 -18 -14 -16 14Z', '#fffdf6') +
    T(256, 110, 'SUPÉRETTE', TRAIT, 22, 800) + L('M170 126h172', GRIS, 3) + T(210, 170, 'BAGUETTE', TRAIT, 18, 600) + T(318, 170, '1,30', TRAIT, 18, 600) + T(206, 202, 'JOURNAL', TRAIT, 18, 600) + T(318, 202, '1,50', TRAIT, 18, 600) +
    L('M170 226h172', GRIS, 3) + T(200, 262, 'TOTAL', TRAIT, 22, 800) + T(310, 262, '2,80 €', TRAIT, 22, 800) + T(256, 320, 'MERCI', GRIS, 18, 700) + serie(14, (i) => Rp(176 + i * 12, 340, i % 3 ? 4 : 7, 30, TRAIT)),
  'souvenir-2028-caillou-compagnie-connecte':
    F('M120 330q-20 -110 110 -130q120 -16 160 60q30 70 -40 100q-80 30 -170 10q-50 -12 -60 -40Z', '#a8a29a') + ombre('M140 350q100 30 210 -6q40 -20 40 -50q10 60 -50 80q-110 30 -200 -24Z') +
    reflet('M170 250q40 -40 110 -36q-70 14 -100 50Z') + Cp(220, 290, 9, TRAIT) + Cp(300, 290, 9, TRAIT) + L('M240 318q20 16 40 0', TRAIT, 6) + Cp(200, 312, 10, '#e8889a88') + Cp(320, 312, 10, '#e8889a88') +
    L('M120 330q-40 0 -60 -40', ROUGE, 7) + L('M380 150a40 40 0 0 1 40 40M380 120a70 70 0 0 1 70 70', BLEU_CLAIR, 7) + Cp(384, 186, 8, BLEU_CLAIR),
  // Rares
  'souvenir-2026-coupe-du-monde-48':
    C(256, 236, 150, '#fbfbfb') + F('M256 186l48 34 -18 56h-60l-18 -56Z', NOIR, 4) + L('M256 186v-52M304 220l50 -16M286 276l30 44M226 276l-30 44M208 220l-50 -16', TRAIT, 5) +
    F('M226 92q30 -10 60 0l-12 40h-36Z', NOIR, 4) + F('M378 170l22 52 -36 -6 -8 -36Z', NOIR, 4) + F('M134 170l-22 52 36 -6 8 -36Z', NOIR, 4) + F('M196 360l-20 18q40 18 80 18l-10 -30Z', NOIR, 4) + F('M316 360l20 18q-40 18 -80 18l10 -30Z', NOIR, 4) +
    reflet('M150 170q40 -70 120 -80q-80 30 -100 90Z'),
  'souvenir-2029-apophis-selfie':
    R(150, 70, 212, 360, '#26262c', 30) + Rp(166, 100, 180, 296, '#1d3f78', 8) + Cp(300, 160, 30, '#8e857a') + Cp(290, 152, 6, '#6e675e') + Cp(310, 170, 7, '#6e675e') + L('M330 140L380 100', OR_CLAIR, 3) +
    Cp(220, 340, 50, '#f2c9a0') + P('M170 396q50 -40 100 0Z', ROUGE) + Cp(204, 334, 5, TRAIT) + Cp(236, 334, 5, TRAIT) + L('M206 356q14 10 28 0', TRAIT, 4) + P('M174 320q10 -50 50 -46q40 4 44 40q-30 -24 -94 6Z', BRUN) +
    scintille(190, 130, 0.6) + scintille(240, 200, 0.4) + Rp(232, 84, 48, 8, '#3a3a40', 4),
  'souvenir-2030-coupe-du-monde-centenaire':
    F('M70 150h372v200H70Z', '#f6ecd6') + L('M330 160v180', TRAIT, 4) + P('M70 150h372v40H70Z', '#2b6b4a') + T(256, 180, 'MONDIAL', '#ffffff', 28, 800) +
    T(200, 250, '1930', BRUN, 46, 900) + T(200, 310, '2030', ROUGE, 46, 900) + C(388, 240, 28, '#ffffff', 4) + F('M388 226l12 9 -5 14h-14l-5 -14Z', TRAIT, 3) +
    Cp(360, 310, 8, VERT) + Cp(388, 310, 8, OR) + Cp(416, 310, 8, ROUGE) + serie(9, (i) => Cp(330, 168 + i * 20, 3, '#f6ecd6')),
  'souvenir-2038-bug-an-2038':
    R(96, 120, 320, 230, '#c9c3b8', 18) + R(122, 144, 268, 170, '#0e1a14', 10, 5) + T(256, 210, '03:14:08', '#5fe08f', 40, 800, 'DejaVu Sans Mono, monospace') + T(256, 280, '1901', '#ff6060', 64, 900, 'DejaVu Sans Mono, monospace') +
    F('M200 350h112l20 60H180Z', '#b3ada2') + F('M150 410h212v14H150Z', '#9a948a', 4) + L('M170 160l30 50 -16 18 30 40', '#ffffff66', 3),
  'souvenir-2032-casquette-breaking-brisbane':
    F('M110 290q0 -130 140 -130q130 0 150 130Z', ROUGE) + F('M380 286q60 0 80 20q-10 22 -80 20Z', '#a02a38') + L('M250 160v130M180 176q-30 50 -26 114M320 176q30 50 34 114', '#a02a38', 4) +
    Cp(250, 160, 10, '#a02a38') + reflet('M140 260q10 -70 90 -86q-60 30 -70 90Z') + etoile5(220, 240, 24, OR_CLAIR) + F('M90 300h300q10 0 10 10v8H80v-8q0 -10 10 -10Z', '#8a2230', 4),
  'souvenir-2028-echarpe-bleues-stade-de-france':
    F('M70 150l90 -30 280 210 -60 50Z', BLEU) + P('M120 134l40 -14 50 38 -50 22ZM250 230l40 -18 50 38 -50 22Z', '#ffffff') + P('M200 196l40 -16 30 22 -40 18Z', ROUGE) +
    T(300, 300, 'BLEUES', '#ffffff', 34, 900).replace('text-anchor="middle"', 'text-anchor="middle" transform="rotate(37 300 300)"') +
    serie(6, (i) => L(`M${80 + i * 12} ${150 + i * 4}l-20 40`, BLEU, 5)) + serie(6, (i) => L(`M${388 + i * 10} ${370 - i * 8}l20 30`, BLEU, 5)),
  'souvenir-2034-chorale-million-voix':
    F('M120 90h272v300q-30 20 -60 0t-60 0t-60 0t-60 0t-32 0Z', '#fbf6e8') + serie(3, (k) => serie(5, (i) => L(`M140 ${140 + k * 80 + i * 10}h232`, '#8a8070', 2))) +
    serie(3, (k) => note(170 + k * 60, 170 + k * 20, TRAIT) + note(330 - k * 30, 250 + k * 18, TRAIT)) + T(256, 372, 'Pas grave si c’est faux', '#3355aa', 20, 700, MAIN) +
    note(430, 160, OR_CLAIR) + note(80, 240, OR_CLAIR),
  'souvenir-2033-filtre-lapin-ministre':
    R(90, 100, 332, 230, '#2a2a30', 16) + Rp(108, 118, 296, 194, '#4a6a8a', 6) + F('M150 400h212l-30 -70H180Z', '#3a3a40') +
    F('M206 200q-30 -90 -6 -110q20 10 26 100Z', '#ffffff', 5) + F('M306 200q30 -90 6 -110q-20 10 -26 100Z', '#ffffff', 5) + P('M210 180q-16 -60 -6 -76q10 10 12 74ZM302 180q16 -60 6 -76q-10 10 -12 74Z', ROSE) +
    C(256, 240, 56, '#ffffff', 5) + Cp(236, 230, 7, TRAIT) + Cp(276, 230, 7, TRAIT) + F('M250 250h12l-6 8Z', ROSE, 3) + L('M256 258v10M246 270q10 6 20 0', TRAIT, 3) +
    F('M216 300h80l-20 12h-40Z', '#1d1d24', 4) + F('M248 300h16l-4 12h-8Z', ROUGE, 3),
  'souvenir-2030-oreillettes-mariage-traduit':
    F('M120 250q0 -50 46 -50q40 0 40 46v60q0 30 -30 30h-20q-36 0 -36 -46Z', '#fbfbfb') + R(140, 320, 26, 70, '#fbfbfb', 12, 5) +
    F('M392 250q0 -50 -46 -50q-40 0 -40 46v60q0 30 30 30h20q36 0 36 -46Z', '#fbfbfb') + R(346, 320, 26, 70, '#fbfbfb', 12, 5) +
    F('M150 90h110v60h-60l-20 20v-20h-30Z', OR_CLAIR, 5) + T(205, 132, 'ya', TRAIT, 32, 800) + F('M262 170h110v60h-30v20l-20 -20h-60Z', ROSE, 5) + T(317, 212, 'oo', TRAIT, 32, 800) +
    F('M256 330q-30 -30 -14 -46q14 -10 14 6q0 -16 14 -6q16 16 -14 46Z', ROUGE, 4),
  'souvenir-2035-corde-cordee-aveugle':
    P('M60 420L230 120L300 230L360 170L460 420Z', '#55657a') + P('M230 120l40 70 -22 -10 -18 18 -20 -16 -20 6Z', IVOIRE) +
    E(256, 350, 130, 46, '#e0782f') + E(256, 340, 96, 32, '#e0782f') + E(256, 332, 60, 20, '#e0782f') + Cp(256, 330, 14, '#a84f1a') + L('M150 340q30 20 80 20M180 324q40 14 90 10', '#a84f1a', 4) +
    F('M376 310q40 -40 60 0l-10 60q-30 20 -50 -10Z', '#c0c6ce', 5) + P('M388 318q24 -24 38 0l-6 40q-18 12 -30 -6Z', '#55657a'),
  'souvenir-2027-dent-dinosaure-enfant':
    F('M190 400q-20 -160 60 -300q30 60 60 120q20 80 10 180Z', '#e9dcc0') + ombre('M250 100q30 60 60 120q20 80 10 180h-40q14 -150 -30 -300Z') +
    serie(9, (i) => P(`M${312 - i * 0.6} ${236 + i * 18}l10 -4 -8 10Z`, '#b9a77e')) + reflet('M214 360q-6 -120 34 -220q-14 110 -16 220Z') +
    R(330, 330, 120, 70, '#fbf6e8', 6, 4) + L('M346 354h88M346 372h60', GRIS, 4) + L('M80 410h352', '#00000040', 4),
  'souvenir-2036-saumon-seine-paris':
    L('M372 404L402 220L408 160L414 220L444 404M386 330h44M396 260h24M408 160v-30', '#c9c3d6', 6) + L('M388 404q20 -46 40 0', '#c9c3d6', 6) +
    F('M110 250q60 -80 170 -60q50 10 80 50l40 -30 -10 60 10 60 -40 -30q-30 40 -90 50q-110 14 -160 -100Z', '#d98a7a') + P('M140 270q80 30 180 0q-60 50 -140 30q-30 -8 -40 -30Z', '#f2c0b0') +
    serie(6, (i) => Cp(190 + i * 26, 236 - (i % 2) * 8, 4, '#8a4a40')) + Cp(150, 246, 7, TRAIT) + F('M120 260q10 10 24 8', '#d98a7a', 4) +
    L('M40 380q40 -26 80 0t80 0t80 0t80 0t80 0', BLEU_CLAIR, 8) + L('M60 410q40 -26 80 0t80 0t80 0t80 0', BLEU, 8),
  // Épiques
  'souvenir-2026-artemis-ii':
    Cp(380, 130, 70, '#c8c2b6') + Cp(360, 110, 14, '#a8a296') + Cp(400, 150, 16, '#a8a296') +
    F('M232 120h48v260h-48Z', ORANGE) + F('M232 120q24 -40 48 0Z', '#e8e2d6') + F('M236 70h40l-6 50h-28Z', '#e8e2d6', 5) + F('M246 40h20l10 30h-40Z', '#b9c0c8', 5) +
    F('M196 170h28v220h-28Z', '#f4f4f4') + F('M196 170q14 -30 28 0Z', '#f4f4f4') + F('M288 170h28v220h-28Z', '#f4f4f4') + F('M288 170q14 -30 28 0Z', '#f4f4f4') +
    P('M236 384l20 30 20 -30Z', OR_CLAIR) + P('M200 394l10 22 10 -22ZM292 394l10 22 10 -22Z', OR_CLAIR) + scintille(110, 110, 1) + scintille(150, 300, 0.6),
  'souvenir-2031-robot-danseur-trend':
    R(196, 90, 120, 96, '#d5dbe2', 18) + Rp(214, 112, 84, 46, '#1d2a3a', 10) + Cp(238, 134, 8, '#5fe0ff') + Cp(274, 134, 8, '#5fe0ff') + L('M240 168q16 8 32 0', TRAIT, 4) + L('M256 90v-26', TRAIT, 5) + C(256, 58, 9, ROUGE, 4) +
    R(206, 196, 100, 110, '#b9c4d0', 14) + C(256, 250, 16, OR, 4) +
    L('M206 214l-60 -40l-10 -50', '#9aa6b4', 18) + C(136, 120, 14, '#d5dbe2', 4) + L('M306 214l50 50l60 -10', '#9aa6b4', 18) + C(420, 252, 14, '#d5dbe2', 4) +
    L('M230 306l-30 80M282 306l40 70l40 6', '#9aa6b4', 18) + R(176, 382, 50, 18, '#6a7684', 6, 4) + R(342, 372, 50, 18, '#6a7684', 6, 4) +
    note(110, 230, OR_CLAIR) + note(400, 150, OR_CLAIR),
  'souvenir-2036-medaille-100m-9s49':
    F('M200 60h40l40 150h-40Z', BLEU) + F('M312 60h-40l-40 150h40Z', ROUGE) + P('M236 60h40l-20 75Z', '#ffffff') +
    C(256, 290, 104, OR) + C(256, 290, 80, OR_CLAIR, 4) + T(256, 306, '9.49', '#8a6420', 44, 900) + R(236, 190, 40, 24, OR, 4, 5) +
    reflet('M180 240q30 -50 90 -50q-60 20 -80 70Z') + scintille(380, 200, 1.2) + scintille(130, 360, 0.8),
  'souvenir-2033-palme-film-telephone':
    F('M180 380h152l-16 30H196Z', '#cfe6f2', 5) + R(200, 340, 112, 40, '#e8f4fa', 6, 5) +
    L('M256 340q-10 -120 30 -250', '#b8862a', 9) + serie(8, (i) => {
      const y = 300 - i * 28, x = 256 + i * 4;
      return F(`M${x} ${y}q-60 -20 -80 -60q50 0 80 50Z`, OR) + F(`M${x + 2} ${y - 6}q60 -20 76 -64q-50 4 -76 56Z`, OR_CLAIR);
    }) + scintille(150, 140, 1) + scintille(380, 260, 0.8),
  'souvenir-2034-billet-tgv-hydrogene':
    L('M40 400h432', '#5a5a5a', 8) + serie(10, (i) => Rp(50 + i * 44, 404, 24, 8, '#7a5a3a')) +
    F('M60 360V230q0 -40 40 -40h200q100 0 170 90v80Z', '#f4f4f4') + P('M300 190q90 0 160 80l-10 10q-70 -70 -150 -70Z', BLEU) + F('M330 214q70 6 110 56h-110Z', '#2a3a50', 5) +
    serie(3, (i) => R(90 + i * 70, 220, 50, 40, '#2a3a50', 6, 4)) + P('M60 300h410v20H60Z', '#3f6fb5') + C(120, 370, 18, '#5a5a5a', 4) + C(380, 370, 18, '#5a5a5a', 4) +
    Cp(60, 150, 26, '#ffffffaa') + Cp(96, 120, 20, '#ffffff88') + Cp(40, 110, 16, '#ffffff66'),
  'souvenir-2039-coeur-imprime-3d':
    R(140, 50, 232, 40, '#9aa3ad', 8) + F('M240 90h32l-6 30h-20Z', '#5a6068', 5) + L('M256 120v20', '#ff7070', 3) +
    F('M256 400q-150 -90 -150 -190q0 -60 60 -66q50 -4 90 50q40 -54 90 -50q60 6 60 66q0 100 -150 190Z', '#d4485a') +
    serie(7, (i) => L(`M${120 + (i < 2 ? 10 : 0)} ${200 + i * 28}h${272 - (i > 4 ? 60 : 0)}`, '#00000025', 3)) + reflet('M140 200q0 -40 40 -44q-30 20 -24 70Z') +
    L('M256 160q-10 -40 10 -70', '#b8323f', 12) + L('M290 170q20 -40 50 -40', '#4a6ab0', 12),
  'souvenir-2031-ballon-france-championne-rugby':
    F('M200 420l20 -50h72l20 50Z', OR) + E(256, 250, 150, 92, '#c79a5a', -28) + P('M150 290q60 40 200 -40q-60 90 -170 70Z', '#00000022') +
    L('M180 300q76 -40 152 -100', '#ffffff', 5) + serie(7, (i) => L(`M${196 + i * 20} ${286 - i * 14}l12 14`, '#ffffff', 4)) + reflet('M150 220q40 -60 130 -70q-80 30 -110 80Z'),
  'souvenir-2040-couche-ozone-refermee':
    `<circle cx="256" cy="250" r="170" fill="#8fd0ff22" stroke="#8fd0ff" stroke-width="6" stroke-dasharray="16 10"/>` + C(256, 250, 120, '#3f6fb5') +
    F('M170 200q40 -50 90 -40q14 30 -20 44q-6 40 -46 36q-34 -4 -24 -40Z', VERT, 4) + F('M276 260q50 -26 76 14q-12 46 -50 70q-34 -12 -16 -42q-26 -16 -10 -42Z', VERT, 4) + F('M200 300q30 -4 34 26q-8 26 -30 18Z', VERT, 4) +
    reflet('M170 190q40 -60 110 -60q-70 20 -100 70Z') + Cp(440, 70, 30, OR_CLAIR) + L('M410 100l-46 46M440 110l-20 60M400 74l-60 20', OR_CLAIR, 6) + L('M370 140l-20 20M402 168l-8 26', '#ffffff', 6),
  // Légendaires
  'souvenir-2039-premiers-pas-mars':
    P('M0 400q130 -50 260 -20t252 -10V500H0Z', '#b8523a') + Cp(420, 90, 40, '#d9804a') +
    C(256, 230, 140, '#f4f4f4') + F('M150 220q0 -90 106 -90t106 90q0 70 -106 70t-106 -70Z', '#c8962a', 5) + P('M170 210q10 -60 86 -64q-60 20 -66 70Z', '#ffe9a855') +
    P('M200 250q30 -30 60 -10q30 -26 70 6q-30 30 -130 4Z', '#b8523a99') + R(176, 340, 160, 40, '#d5d8dc', 12) + Cp(206, 360, 8, ROUGE) + Cp(236, 360, 8, BLEU) + Cp(266, 360, 8, VERT),
  'souvenir-2044-fin-du-paludisme':
    R(196, 90, 120, 50, '#9aa3ad', 10) + R(206, 140, 100, 30, '#e8e8e8', 4, 5) +
    F('M206 170h100v210q0 20 -20 20h-60q-20 0 -20 -20Z', '#e8f6ff') + P('M212 280h88v94q0 18 -18 18h-52q-18 0 -18 -18Z', '#7ac0e8') + reflet('M220 180h16v190h-16Z') +
    R(214, 210, 84, 54, '#fffdf6', 4, 4) + T(256, 234, 'Plus', '#3355aa', 18, 700, MAIN) + T(256, 254, 'besoin', '#3355aa', 18, 700, MAIN) +
    L('M380 160l40 40M420 160l-40 40', '#c8394a', 8) + L('M400 180q-30 -20 -40 -50M400 180q30 -20 40 -50', '#2a2a2a', 4) + E(400, 180, 14, 8, '#2a2a2a', 0, 3),
  'souvenir-2045-ampoule-fusion':
    `<ellipse cx="256" cy="210" rx="190" ry="70" fill="none" stroke="#ff9ad5" stroke-width="10" opacity=".5"/>` + `<ellipse cx="256" cy="210" rx="150" ry="50" fill="none" stroke="#9ad5ff" stroke-width="6" opacity=".6"/>` +
    Cp(256, 200, 120, '#ffd36a33') + C(256, 200, 90, '#fff4c4') + L('M230 270v-40l12 -30 14 30 14 -30 12 30v40', '#d6862a', 5) +
    F('M218 280h76v24h-76Z', '#c0c6ce', 5) + F('M222 304h68v20h-68Z', '#a9b0b8', 5) + F('M228 324h56l-10 26h-36Z', '#8a9098', 5) +
    serie(10, (i) => `<path d="M256 90v-30" transform="rotate(${-90 + i * 20} 256 200)" stroke="${OR_CLAIR}" stroke-width="6" stroke-linecap="round"/>`) + reflet('M200 170q10 -50 60 -60q-40 30 -44 80Z'),
  'souvenir-2046-prompt-originel-nuit-info':
    F('M100 80h312q16 0 16 16v220q0 16 -16 16H100q-16 0 -16 -16V96q0 -16 16 -16Z', '#d8cfbe') + R(112, 104, 288, 200, '#101814', 10, 5) +
    T(170, 160, '&gt;_', '#5fe08f', 44, 800, 'DejaVu Sans Mono, monospace') + L('M140 200h160M140 230h120M140 260h190', '#5fe08f99', 6) +
    F('M200 332h112l20 50H180Z', '#c4baa8') + F('M140 382h232v20H140Z', '#b0a690', 5) + F('M360 360l60 -20 16 30 -60 22Z', '#f2c14e', 4) + Cp(392, 356, 6, ROUGE),
};

const FONDS: Record<Categorie, [string, string]> = {
  exploit: ['#5a1a24', '#1c080c'], decouverte: ['#1c3150', '#090f1a'], invention: ['#3a2a22', '#130d0a'],
  culture: ['#521b30', '#1a0810'], meme: ['#4a3a17', '#171208'], ecologie: ['#17503a', '#071a13'], societe: ['#55301c', '#1b0f09'],
};
const HALOS = { commun: '#aeb2b8', rare: '#5b87c7', epique: '#a870b8', legendaire: '#d9a932' };

const racine = join(import.meta.dirname, '..');
const dossier = join(racine, 'data/images');
mkdirSync(dossier, { recursive: true });
const chemin = join(racine, 'data/souvenirs.json');
const catalogue = new CatalogueFichier(chemin).tous();
let json = readFileSync(chemin, 'utf8');
const manquants: string[] = [];
for (const s of catalogue) {
  const dessin = DESSINS[s.id];
  if (!dessin) {
    manquants.push(s.id);
    continue;
  }
  const [clair, sombre] = FONDS[s.categorie];
  const halo = HALOS[s.rarete];
  writeFileSync(join(dossier, `${s.id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="500" viewBox="0 0 512 500">
<defs><radialGradient id="f" cx="50%" cy="40%" r="80%"><stop offset="0" stop-color="${clair}"/><stop offset="1" stop-color="${sombre}"/></radialGradient>
<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dc" stop-opacity=".22"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></linearGradient>
<radialGradient id="o"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
<rect width="512" height="500" fill="url(#f)"/><path d="M196 0h120l170 440H26Z" fill="url(#p)"/><ellipse cx="256" cy="424" rx="200" ry="30" fill="url(#o)"/>
${dessin}
<rect x="8" y="8" width="496" height="484" rx="6" fill="none" stroke="${halo}" stroke-width="8"/>
<rect x="24" y="24" width="464" height="452" rx="3" fill="none" stroke="#c9a24b" stroke-width="2" opacity=".7"/>
</svg>
`);
  // Ne remplace que le chemin par défaut (.webp encore absent), pas une image choisie par l'équipe.
  json = json.replace(`"images/${s.id}.webp"`, `"images/${s.id}.svg"`);
}
writeFileSync(chemin, json);
console.log(`${catalogue.length - manquants.length} illustrations écrites.`);
if (manquants.length) console.log(`Sans dessin : ${manquants.join(', ')}`);
