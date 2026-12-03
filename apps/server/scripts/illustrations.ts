// Dessine une illustration SVG par souvenir dans data/images/ (créations originales,
// sans ressource tierce). Usage : pnpm illustrer
// Un fichier qui porte déjà ce nom est réécrit ; pour remplacer un dessin par une
// autre image, déposer le fichier et changer le champ `image` dans souvenirs.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Categorie } from '@musee/shared';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';

// ---------- Palette et primitives ----------
const W = '#f4eee0', C = '#e6cd8c', M = '#c4455a', O = '#d6a73a', V = '#55a982', B = '#4f78ad', P = '#8f5f8e', R = '#cf6650', S = '#14100e', G = '#9a9082';

const attrs = (couleur: string, plein: boolean, e: number) =>
  plein ? `fill="${couleur}"` : `fill="none" stroke="${couleur}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"`;
const p = (d: string, c = W, e = 10) => `<path d="${d}" ${attrs(c, false, e)}/>`;
const f = (d: string, c = W) => `<path d="${d}" ${attrs(c, true, 0)}/>`;
const o = (x: number, y: number, r: number, c = W, e = 10) => `<circle cx="${x}" cy="${y}" r="${r}" ${attrs(c, false, e)}/>`;
const d = (x: number, y: number, r: number, c = W) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const el = (x: number, y: number, rx: number, ry: number, c = W, e = 10, rot = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" ${attrs(c, false, e)}/>`;
const r = (x: number, y: number, l: number, h: number, c = W, e = 10, arrondi = 12) =>
  `<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${arrondi}" ${attrs(c, false, e)}/>`;
const bloc = (x: number, y: number, l: number, h: number, c = W, arrondi = 8) => `<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${arrondi}" fill="${c}"/>`;
const t = (x: number, y: number, texte: string, c = W, taille = 48) =>
  `<text x="${x}" y="${y}" fill="${c}" font-family="monospace" font-weight="bold" font-size="${taille}" text-anchor="middle">${texte}</text>`;
const serie = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const feuille = (x: number, y: number, a: number, c = V, k = 1) =>
  `<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0 0C20 -30 60 -30 80 0C60 30 20 30 0 0Z" fill="${c}"/>`;
const goutte = (x: number, y: number, k = 1, c = C) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -30C14 -8 22 2 22 12a22 22 0 1 1 -44 0C-22 2 -14 -8 0 -30Z" fill="${c}"/>`;
const eclair = (x: number, y: number, k = 1, c = O) => `<path transform="translate(${x} ${y}) scale(${k})" d="M8 -40L-22 8H-2L-10 40L22 -10H2Z" fill="${c}"/>`;
const etoile = (x: number, y: number, k = 1, c = W) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -12L3 -3L12 0L3 3L0 12L-3 3L-12 0L-3 -3Z" fill="${c}"/>`;
const onde = (y: number, c = C, e = 8) => p(`M66 ${y}q32 -24 64 0t64 0t64 0t64 0t64 0t64 0`, c, e);

// ---------- Un dessin par souvenir (zone utile : 512 × 500) ----------
const DESSINS: Record<string, string> = {
  'souvenir-2026-cafetiere-quantique':
    r(170, 190, 150, 170, W, 12, 20) + p('M320 225h30a40 40 0 0 1 0 80h-30') + bloc(185, 280, 120, 65, O) +
    p('M205 150q-20 -25 0 -50M245 150q-20 -25 0 -50M285 150q-20 -25 0 -50', C, 8) + el(245, 275, 175, 55, M, 5, -20) + el(245, 275, 175, 55, C, 5, 22) + d(84, 330, 12, M) + d(407, 345, 12, C),
  'souvenir-2026-clavier-auto-debogueur':
    r(136, 130, 240, 240, W, 14, 34) + r(172, 156, 168, 160, C, 8, 24) + t(256, 258, 'F13', W, 70) + t(256, 303, ';', M, 56) + o(256, 285, 36, R, 7) + p('M231 260l50 50', R, 7) + eclair(420, 150, 1.2),
  'souvenir-2027-pave-piezo-festif':
    f('M256 250L430 320L256 390L82 320Z', '#33221a') + p('M256 250L430 320L256 390L82 320ZM169 285l174 70M343 285l-174 70', C, 7) + p('M82 320v34l174 70 174 -70v-34M256 390v34', C, 7) +
    eclair(256, 200, 1.7) + eclair(150, 210, 1, M) + eclair(365, 205, 1, M) + t(130, 130, '♪', V, 70) + t(390, 120, '♫', V, 70),
  'souvenir-2027-chaussette-gps':
    f('M205 120h100v145l65 55a45 45 0 0 1 -55 70l-105 -75q-15 -12 -15 -35Z', P) + p('M205 160h100M205 190h100', W, 12) + d(250, 290, 18, O) + o(250, 290, 40, C, 6) + p('M130 230a130 130 0 0 1 40 -75M100 220a165 165 0 0 1 48 -95', C, 8) + t(385, 190, 'bip', C, 44),
  'souvenir-2028-parapluie-aerodynamique':
    p('M256 240v150a26 26 0 0 1 -52 0', W, 14) + bloc(240, 225, 32, 40, M) + `<path d="M96 250a160 140 0 0 1 320 0" fill="#e6cd8c22" stroke="${C}" stroke-width="7" stroke-dasharray="18 14"/>` +
    goutte(120, 100, 0.8, B) + goutte(255, 60, 0.8, B) + goutte(400, 105, 0.8, B) + goutte(60, 200, 0.6, B) + goutte(455, 205, 0.6, B) + p('M140 135l-35 -10M372 135l35 -10', C, 5),
  'souvenir-2028-banc-public-chauffant-compost':
    bloc(112, 215, 288, 22, O) + bloc(112, 255, 288, 22, O) + bloc(96, 305, 320, 30, W) + p('M130 215v175M382 215v175M105 390h50M357 390h50') +
    p('M180 180q-22 -28 0 -55M256 180q-22 -28 0 -55M332 180q-22 -28 0 -55', R, 9) + feuille(180, 380, -15, V) + feuille(250, 395, 25, O, 0.9) + feuille(290, 365, -40, V, 0.7),
  'souvenir-2029-traducteur-mycelium':
    f('M150 190a106 90 0 0 1 212 0Z', M) + d(210, 150, 14) + d(280, 135, 18) + d(320, 170, 9) + bloc(228, 190, 56, 80, W) +
    p('M240 270q-20 50 -110 60M256 270v80l-60 50M272 270q30 60 110 55M256 350l70 55M150 325l-30 60M365 325l40 60', V, 6) + d(130, 330, 9, C) + d(196, 400, 9, C) + d(326, 405, 9, C) + d(405, 385, 9, C) + onde(442, C, 6),
  'souvenir-2029-lunettes-sous-titres-irl':
    r(80, 170, 150, 100, W, 12, 40) + r(282, 170, 150, 100, W, 12, 40) + p('M230 200q26 -20 52 0M80 195l-35 -40M432 195l35 -40') +
    p('M110 225h90M312 225h90M125 245h60M327 245h60', C, 7) + r(130, 320, 252, 80, M, 8, 22) + f('M220 322l25 -30 15 30Z', M) + t(256, 373, 'hello=salut', W, 30),
  'souvenir-2030-brique-algues-captantes':
    f('M96 220l90 -60h230l-90 60Z', '#4c8267') + bloc(96, 220, 230, 150, '#2f5c47', 0) + f('M326 220l90 -60v150l-90 60Z', '#223f32') + p('M96 220h230v150H96ZM96 220l90 -60h230l-90 60M416 160v150l-90 60', V, 7) +
    d(140, 270, 16, V) + d(210, 320, 22, V) + d(270, 260, 12, V) + d(160, 340, 9, V) + t(135, 110, 'CO2', C, 44) + p('M180 120l45 60m0 -28v28h-28', C, 7),
  'souvenir-2030-velo-pliable-poche':
    o(140, 310, 75, C, 12) + o(372, 310, 75, C, 12) + p('M140 310l70 -120h110l-66 120H140M210 190l46 120M320 190l52 120M188 165h55M320 190l-10 -45h42', W, 11) + d(256, 310, 16, M) + eclair(256, 105, 1.2) + p('M90 140q30 -45 80 -45M422 140q-30 -45 -80 -45', M, 6),
  'souvenir-2031-oreiller-sommeil-polyphasique':
    f('M96 270q-25 -70 40 -60q120 30 240 0q65 -10 40 60q-15 45 0 90q25 70 -40 60q-120 -30 -240 0q-65 10 -40 -60q15 -45 0 -90Z', P) + p('M130 315q32 -45 63 0t63 0t63 0t63 0', W, 9) +
    t(300, 175, 'z', C, 50) + t(340, 135, 'Z', C, 66) + t(395, 90, 'Z', C, 86) + f('M140 75a55 55 0 1 0 55 80a45 45 0 0 1 -55 -80Z', O),
  'souvenir-2031-label-reparabilite-infinie':
    o(256, 240, 150, O, 14) + o(256, 240, 122, O, 4) + t(256, 245, '100', W, 90) + t(256, 300, 'ANS', C, 44) + p('M175 140l34 34M337 140l-34 34', M, 10) + d(175, 140, 18, M) + d(337, 140, 18, M) + f('M190 375l-30 80 45 -20 25 38 22 -82Z', M) + f('M322 375l30 80 -45 -20 -25 38 -22 -82Z', M),
  'souvenir-2032-peinture-radiative-fraiche':
    f('M110 290l146 -105 146 105Z', W) + r(140, 290, 232, 110, W, 10, 4) + bloc(230, 320, 52, 80, C) + d(110, 100, 42, O) + serie(8, (i) => `<path d="M110 40v-18" transform="rotate(${i * 45} 110 100)" stroke="${O}" stroke-width="8" stroke-linecap="round"/>`) +
    p('M165 140l62 62l80 -122m-35 10l35 -10l5 36', O, 8) + etoile(420, 210, 2.4, C) + etoile(385, 125, 1.4, C),
  'souvenir-2033-bibliotheque-semences-quartier':
    r(150, 80, 212, 350, R, 14, 18) + bloc(165, 98, 182, 36, R) + t(256, 126, 'GRAINES', W, 30) + p('M165 230h182M165 330h182', W, 7) +
    serie(6, (i) => { const x = 200 + (i % 3) * 56, y = i < 3 ? 230 : 330; return bloc(x - 17, y - 32, 34, 28, O, 4) + p(`M${x} ${y - 32}v-20`, V, 6) + feuille(x, y - 50, -30 - (i % 2) * 110, V, 0.35); }) + t(256, 395, 'TROC', C, 40),
  'souvenir-2034-drone-pollinisateur-papier':
    f('M70 215L300 160L250 240Z', W) + f('M250 240L300 160L330 290Z', G) + p('M70 215L300 160L330 290L250 240Z', C, 6) + p('M345 270q45 30 25 80t30 55', M, 5) + d(345, 270, 10, O) +
    serie(5, (i) => d(140 + i * 22, 300 + i * 14, 6, O)) + serie(5, (i) => `<ellipse cx="150" cy="342" rx="17" ry="30" fill="${M}" transform="rotate(${i * 72} 150 372)"/>`) + d(150, 372, 17, O),
  'souvenir-2035-cinema-holographique-plein-air':
    `<path d="M120 380L90 90h340l-50 290Z" fill="#e6cd8c22"/>` + r(110, 100, 292, 175, C, 6, 8) + f('M228 148l75 40 -75 40Z', M) + bloc(200, 375, 112, 55, W, 12) + d(256, 375, 18, O) + p('M120 380L110 275M392 380l10 -105', C, 4) +
    serie(14, (i) => d(80 + ((i * 97) % 360), 290 + ((i * 53) % 75), 4, B)),
  'souvenir-2028-batterie-sel-marin':
    r(140, 140, 232, 260, W, 14, 26) + bloc(185, 110, 45, 30, W) + bloc(282, 110, 45, 30, W) + f('M155 265q25 -22 50 0t50 0t50 0t52 0v108q0 12 -12 12H167q-12 0 -12 -12Z', B) + eclair(256, 220, 1.4) + t(208, 190, '+', C) + t(305, 190, '−', C) + t(256, 355, 'Na', W, 60),
  'souvenir-2030-exosquelette-maraicher':
    o(256, 100, 38) + p('M256 145v125M256 175l-80 55 -20 70M256 175l80 55 20 70M256 270l-55 150M256 270l55 150') + p('M232 160v115M280 160v115', O, 12) + r(212, 175, 88, 22, C, 7) + r(212, 245, 88, 22, C, 7) + d(201, 345, 15, M) + d(311, 345, 15, M) + p('M190 270h132', M, 10) + feuille(100, 410, -50, V) + feuille(405, 420, -125, V),
  'souvenir-2032-cartouche-hydrogene-pateux':
    r(186, 130, 140, 290, W, 14, 48) + bloc(224, 90, 64, 40, C) + bloc(200, 225, 112, 130, V, 22) + t(256, 310, 'H₂', S, 64) + t(256, 195, '1000km', O, 28) + p('M120 250q-35 40 0 80M392 250q35 40 0 80', V, 8),
  'souvenir-2033-ble-perenne-azote':
    p('M256 380V110', O, 10) + serie(5, (i) => feuille(256, 150 + i * 36, -140, O, 0.8) + feuille(256, 150 + i * 36, -40, O, 0.8)) + feuille(256, 105, -90, O, 0.7) +
    p('M90 380h332', V, 9) + p('M256 380q-10 40 -70 70M256 380v75M256 380q10 40 70 70', V, 6) + t(120, 200, 'N₂', C, 58) + p('M130 225q0 60 80 90m-30 2h30l-8 -28', C, 7) + o(400, 150, 42, M, 7) + t(400, 168, '∞', M, 52),
  'souvenir-2034-urne-consensus-liquide':
    r(130, 220, 252, 200, W, 12, 18) + f('M142 300q30 -28 60 0t60 0t60 0t48 0v100q0 8 -8 8H150q-8 0 -8 -8Z', C) + bloc(205, 205, 102, 22, S) + p('M205 216h102', W, 8) + goutte(256, 130, 2, M) +
    d(110, 120, 20, V) + d(400, 110, 20, O) + d(95, 205, 14, O) + d(420, 200, 14, V) + p('M110 120L95 205M400 110l20 90M110 120l100 20M400 110l-100 30', W, 4),
  'souvenir-2035-bacterie-plastivore-abysses':
    el(256, 235, 135, 85, V, 12, -18) + el(256, 235, 105, 60, V, 4, -18) + p('M130 285q-45 15 -35 60t-30 55M175 320q-10 45 20 65t10 55', V, 7) + d(215, 235, 20) + d(285, 205, 20) + d(220, 238, 9, S) + d(290, 208, 9, S) + p('M235 285q30 18 60 -12', W, 8) +
    f('M385 270l32 -12 20 28 -28 22Z', M) + f('M415 345l24 5 -5 28 -26 -8Z', R) + f('M370 135l30 8 -14 28Z', O) + o(90, 120, 14, C, 5) + o(130, 80, 9, C, 4) + o(450, 100, 11, C, 4),
  'souvenir-2036-capsule-archivage-adn':
    r(168, 70, 176, 370, C, 9, 88) + p('M206 130C340 190 170 250 306 310S240 370 230 385', M, 11) + p('M306 130C170 190 340 250 206 310S270 370 282 385', O, 11) + serie(7, (i) => p(`M${228 + (i % 2) * 8} ${150 + i * 37}h${48 - (i % 2) * 16}`, W, 5)) + t(100, 170, '01', G, 38) + t(415, 260, '10', G, 38) + t(95, 350, '♪', V, 54) + t(420, 400, '©', V, 44),
  'souvenir-2037-cerf-volant-eolien-stratospherique':
    f('M300 60l100 80 -100 50 -70 -90Z', M) + p('M300 60v130M230 100l170 40', W, 6) + p('M300 190Q250 300 150 420', W, 4) + bloc(110, 415, 80, 30, C) + onde(215, C, 6) + onde(260, C, 4) + eclair(215, 360, 0.9) + el(110, 110, 55, 24, G, 6) + el(420, 320, 50, 20, G, 6),
  'souvenir-2038-vaccin-universel-coronavirus':
    r(116, 160, 280, 200, W, 12, 90) + o(256, 260, 62, C, 8) + p('M256 230v60M226 260h60', R, 16) + serie(6, (i) => d(150 + (i % 2) * 20, 215 + Math.floor(i / 2) * 45, 6, C) + d(362 - (i % 2) * 20, 215 + Math.floor(i / 2) * 45, 6, C)) +
    p('M256 40L336 70q0 55 -80 80q-80 -25 -80 -80Z', V, 9) + p('M228 92l22 22 40 -40', V, 10) + serie(5, (i) => p(`M${196 + i * 30} 375l6 40 6 -40`, G, 5)),
  'souvenir-2039-symphonie-collaborative-planetaire':
    o(256, 220, 140, C, 7) + el(256, 220, 60, 140, C, 4) + p('M116 220h280M135 150h242M135 290h242', C, 4) + t(256, 250, '♫', W, 120) + t(80, 110, '♪', M, 62) + t(440, 130, '♪', O, 62) + t(70, 360, '♬', O, 58) + t(440, 350, '♬', M, 58) + p('M130 405h252M150 430h212', W, 6) + serie(8, (i) => bloc(150 + i * 28, 405, 10, 16, W, 2)),
  'souvenir-2040-robot-tri-urbain-biomimetique':
    el(160, 260, 70, 52, C, 11) + el(265, 250, 42, 34, C, 11) + o(355, 220, 45, C, 11) + d(370, 210, 11, M) + p('M370 178q20 -55 60 -55M345 175q-5 -50 25 -75', W, 7) + p('M235 275l-35 60 -35 25M265 285v60l-5 35M295 275l40 55 40 25', W, 9) + p('M390 245l45 15M385 265l30 30', O, 9) + o(440, 330, 28, O, 9) + d(440, 330, 8, O) + t(120, 150, '♻', V, 80),
  'souvenir-2041-observatoire-neutrinos-portatif':
    f('M110 235l215 -110 45 90 -215 110Z', P) + p('M110 235l215 -110 45 90 -215 110ZM130 275l-45 25 -22 -45 45 -22', W, 9) + p('M230 280l-65 155M230 280l75 155M230 280v155', W, 9) + d(420, 90, 35, O) + o(420, 90, 55, O, 3) + p('M390 115L355 155', C, 7) + p('M440 150l-65 45M355 70L330 120', C, 3) + etoile(90, 90, 1.8) + etoile(200, 60, 1.1) + etoile(450, 260, 1.5),
  'souvenir-2036-dirigeable-cargo-solaire':
    el(245, 200, 175, 82, W, 12) + el(245, 200, 80, 82, C, 4) + p('M105 148h280', O, 18) + serie(6, (i) => p(`M${135 + i * 44} 138v20`, S, 5)) + f('M405 175l65 -55 -10 80 10 80 -65 -55Z', M) + p('M190 278l15 40M300 278l-15 40', W, 6) + r(185, 318, 120, 48, O, 9) + el(90, 400, 60, 18, G, 6) + el(380, 420, 75, 20, G, 6) + d(440, 70, 28, O),
  'souvenir-2037-chalutier-magnetique-orbital':
    `<path d="M0 500q0 -150 256 -150t256 150Z" fill="#163a7a"/>` + p('M30 440q60 -80 226 -85', V, 7) + r(80, 130, 70, 55, C, 9) + p('M80 155H35M150 155h45', C, 9) + r(355, 100, 70, 55, C, 9) + p('M355 125h-45M425 125h45', C, 9) +
    p('M115 188Q250 340 390 158M135 188Q250 290 370 158M165 218l10 40M230 235l5 50M305 225l-5 50M355 190l-5 38', M, 5) + f('M215 190l30 -10 8 25 -26 12Z', O) + f('M285 165l22 12 -15 20Z', G) + bloc(250, 235, 22, 16, R) + etoile(260, 60, 1.6) + etoile(60, 60, 1) + etoile(470, 230, 1.2),
  'souvenir-2038-membrane-osmotique-solaire':
    d(256, 80, 40, O) + serie(5, (i) => p(`M${156 + i * 50} 140v45`, O, 7)) + p('M90 250l55 -40h280l-55 40Z', W, 8) + serie(15, (i) => o(165 + (i % 5) * 48 - Math.floor(i / 5) * 14, 219 + Math.floor(i / 5) * 11, 5, C, 3)) +
    goutte(200, 315, 1.1) + goutte(285, 345, 0.9) + goutte(235, 395, 0.7) + onde(455, B, 9) + r(335, 300, 75, 105, W, 8) + bloc(343, 350, 59, 47, C),
  'souvenir-2039-tissu-myoelectrique-regeneratif':
    p('M190 105l-85 55 35 70 40 -22v200h152V208l40 22 35 -70 -85 -55q-30 40 -66 40t-66 -40Z', W, 10) + p('M215 190q40 55 0 110t0 105M297 190q-40 55 0 110t0 105M180 260q76 30 152 0M180 340q76 30 152 0', M, 7) + d(256, 285, 22, O) + eclair(256, 285, 0.5, S) + eclair(95, 320, 1.1, C) + eclair(420, 320, 1.1, C),
  'souvenir-2040-charte-communs-numeriques':
    r(136, 80, 240, 330, W, 11, 14) + t(256, 160, '&lt;/&gt;', C, 66) + p('M175 205h162M175 240h162M175 275h110', G, 9) + o(256, 355, 36, O, 9) + t(256, 370, 'cc', O, 40) + f('M360 350l65 25v30q-10 45 -65 65q-55 -20 -65 -65v-30Z', M) + p('M332 405l22 22 36 -40', W, 9),
  'souvenir-2041-processeur-neuromorphique':
    r(150, 135, 212, 212, C, 12, 22) + serie(4, (i) => p(`M${185 + i * 47} 135V85M${185 + i * 47} 347v50M150 ${170 + i * 47}H100M362 ${170 + i * 47}h50`, W, 9)) +
    p('M200 200l60 25 55 -30M200 200l25 85 35 -60 40 65 15 -95M225 285h75', M, 5) + d(200, 200, 14, O) + d(260, 225, 17, O) + d(315, 195, 12, O) + d(225, 285, 12, O) + d(300, 290, 15, O) + feuille(380, 440, -35, V),
  'souvenir-2042-foret-urbaine-verticale-autonome':
    r(190, 90, 132, 345, O, 9, 10) + serie(5, (i) => { const y = 135 + i * 65; return p(`M150 ${y + 25}h212`, W, 8) + d(160, y, 22, V) + d(190, y + 6, 15, '#3b7f5f') + d(352, y - 4, 24, V) + d(322, y + 8, 14, '#3b7f5f') + bloc(235, y - 12, 18, 26, C, 3) + bloc(268, y - 12, 18, 26, C, 3); }) +
    d(256, 80, 38, V) + p('M60 437h392', V, 10) + goutte(90, 250, 1) + eclair(425, 250, 1.2),
  'souvenir-2043-universite-ouverte-universelle':
    r(140, 90, 232, 330, P, 13, 20) + p('M175 90v330', P, 7) + f('M268 150l95 38 -95 38 -95 -38Z', O) + p('M220 210v38q48 30 96 0v-38M355 193v55', O, 9) + o(268, 325, 48, C, 7) + el(268, 325, 20, 48, C, 4) + p('M220 325h96', C, 4) + etoile(90, 140, 1.8, M) + etoile(425, 380, 2, M) + etoile(430, 110, 1.3),
  'souvenir-2042-traite-sanctuaire-planetaire':
    d(256, 240, 150, '#2c5a8c') + f('M150 160q50 -55 110 -35q10 35 -30 45q-5 45 -50 40q-40 -5 -30 -50Z', V) + f('M285 250q60 -30 90 15q-15 55 -60 85q-40 -15 -20 -50q-30 -20 -10 -50Z', V) + f('M180 300q35 -5 40 30q-10 30 -35 20Z', V) +
    p('M210 170Q300 190 330 275M205 190Q150 250 195 320M200 330q55 20 100 -5', O, 6) + o(256, 240, 150, W, 7) + p('M120 400q40 70 135 65M392 400q-40 70 -135 65', V, 9) + feuille(120, 400, -120, V) + feuille(392, 400, -60, V) + etoile(70, 80, 1.8, O) + etoile(450, 90, 1.8, O),
  'souvenir-2044-coeur-fusion-aneutronique':
    d(256, 240, 105, '#c4455a33') + d(256, 240, 68, M) + d(256, 240, 40, O) + d(256, 240, 18, W) + el(256, 240, 180, 62, C, 9) + el(256, 240, 180, 62, C, 9, 60) + el(256, 240, 180, 62, C, 9, -60) + d(436, 240, 15) + d(166, 84, 15) + d(166, 396, 15),
  'souvenir-2045-interface-acoustique-cetaces':
    `<path d="M0 190q64 -30 128 0t128 0t128 0t128 0V500H0Z" fill="#1a3350"/>` + f('M95 345q30 -95 170 -80q85 10 105 55l55 -45q-5 35 -25 55q25 15 30 45l-65 -30q-40 55 -150 50q-110 -5 -120 -50Z', B) + d(150, 335, 9, W) + p('M115 380q40 15 85 0', W, 6) +
    bloc(335, 130, 52, 75, O, 20) + p('M361 130V80', W, 7) + d(361, 75, 10, R) + p('M305 225q-30 15 -55 20M325 250q-35 35 -85 40', C, 6) + p('M135 255q-20 -40 10 -70M105 270q-45 -60 -5 -115', M, 7) + t(225, 130, '?!', W, 60),
  'souvenir-2046-prompt-originel-nuit-info':
    f('M80 110h300l-18 40 52 30v230l-40 -14 -30 24H80l22 -55 -22 -30Z', '#1d1512') + p('M80 110h300l-18 40 52 30v230l-40 -14 -30 24H80l22 -55 -22 -30Z', O, 9) + d(115, 145, 9, R) + d(143, 145, 9, O) + d(171, 145, 9, V) +
    t(150, 245, '&gt;_', V, 66) + bloc(195, 205, 24, 48, V, 2) + p('M120 295h200M120 330h150M120 365h230', C, 8) + t(425, 110, '4h', M, 54) + etoile(450, 260, 2.4, O) + etoile(60, 440, 1.8, O),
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
<defs><radialGradient id="f" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="${clair}"/><stop offset="1" stop-color="${sombre}"/></radialGradient>
<radialGradient id="h"><stop offset="0" stop-color="${halo}" stop-opacity=".2"/><stop offset="1" stop-color="${halo}" stop-opacity="0"/></radialGradient></defs>
<rect width="512" height="500" fill="url(#f)"/><circle cx="256" cy="245" r="240" fill="url(#h)"/>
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
