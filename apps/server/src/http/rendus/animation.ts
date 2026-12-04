import type { Writable } from 'node:stream';
import type { ResultatCaisse, ResultatJeu } from '@musee/shared';
import { roue } from './roulette.ts';
import type { Style } from './style.ts';
import * as texte from './texte.ts';
import type { OptionsCadre } from './texte.ts';

export const DUREE_ANIM_MS = 2000;
export const DUREE_ACCUEIL_MS = 5000;

const lignes = (image: string) => image.split('\n').length - 1;

/** Écrit les images l'une après l'autre en redessinant sur place (images terminées par \n). */
export async function diffuser(sortie: Writable, images: string[], dureeMs = DUREE_ANIM_MS): Promise<void> {
  const fermee = () => sortie.destroyed || sortie.writableEnded;
  for (const [i, image] of images.entries()) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, dureeMs / images.length));
      if (fermee()) return;
      sortie.write(`\x1b[${lignes(images[i - 1]!)}A\x1b[J`);
    }
    if (fermee()) return;
    sortie.write(image);
  }
}

const ETAPES = 9;
// Symboles réels de la machine (domain/minijeux/MachineASous.ts), recopiés pour ne pas toucher au domaine.
const SYMBOLES = ['NEURONE', 'CERISE', 'ETOILE', 'CLOCHE', '7'];
const etapes = Array.from({ length: ETAPES }, (_, i) => i);

type Details = { numero: number; rouleaux: string[]; segments: number[]; index: number; grille: string[] };

/** Images d'un coup : le cadre complet dont seul le bloc de détails bouge ; la dernière est le rendu final. */
export function imagesJeu(r: ResultatJeu, base: string, st: Style): string[] {
  const d = r.details as Details;
  // Déterministe : le ralentissement part de la valeur finale (écarts 64, 49... 0).
  // Un rouleau qui tourne ne montre jamais son symbole final : il ne peut se figer que sur lui.
  const tourne = (final: string, j: number, i: number) => {
    const autres = SYMBOLES.filter((x) => x !== final);
    return autres[(i + 2 * j) % autres.length]!;
  };
  const recule = (i: number) => (ETAPES - 1 - i) ** 2;
  const detail = (i: number): string[] => {
    switch (r.jeu) {
      case 'roulette': return [`La bille roule... ${(d.numero + recule(i)) % 37}`];
      case 'machine': return [`  [ ${d.rouleaux.map((s, j) => (i >= 3 + 2 * j ? s : tourne(d.rouleaux[j]!, j, i)).padEnd(7)).join(' | ')} ]`];
      case 'roue': return [`La roue tourne... x${d.segments[(d.index + recule(i)) % d.segments.length]}`];
      case 'grattage': return [0, 1, 2].map((l) => `  ${d.grille.slice(l * 3, l * 3 + 3).map((s, c) => (l * 3 + c < i ? s : '?').padEnd(4)).join(' ')}`);
    }
  };
  const cadre = (i: number) => texte.cadre(r.jeu.toUpperCase(), [texte.ligneMise(r), '', ...detail(i)], st);
  return [...etapes.map(cadre), texte.jeu(r, base, st)];
}

// Bordure par image : pulsation gris, bleu, violet, or, violet, bleu ; flash blanc ; rareté révélée (x2).
const PULSE = [244, 39, 135, 220, 135, 39];

/** Images d'une caisse : les souvenirs défilent (cadre qui pulse), flash, révélation, puis le contenu. */
export function imagesCaisse(r: ResultatCaisse, base: string, st: Style): string[] {
  const n = r.defilement.length;
  const cadre = (i: number) => {
    const fin = Math.max(1, Math.round((n * (i + 1)) / ETAPES));
    const opt: OptionsCadre = i < PULSE.length ? { couleur: PULSE[i] } : i === PULSE.length ? { flash: true } : { rarete: r.souvenir.rarete };
    return texte.cadre(`CAISSE ${r.caisse.toUpperCase()}`, [`... ${r.defilement.slice(Math.max(0, fin - 4), fin).join(' ... ')} ...`], st, opt);
  };
  return [...etapes.map(cadre), texte.caisse(r, base, st)];
}

const TOURS_ACCUEIL = 2;
const IMAGES_TOUR = 20;
const IMAGES_FIN = 4;

/** Images de l'accueil : la bille ralentit (quadratique) et se pose sur le 0, BIENVENUE s'affiche, puis l'accueil. */
export function imagesAccueil(base: string, st: Style): string[] {
  const total = TOURS_ACCUEIL * 16;
  const image = (bille: number, centre?: string[]) => texte.cadre('UNE NUIT AU MUSÉE', roue(st, bille, { centre }).map((l) => ' '.repeat(18) + l), st);
  const tour = Array.from({ length: IMAGES_TOUR }, (_, i) => {
    const t = (i + 1) / IMAGES_TOUR;
    return image(Math.round(total * (1 - (1 - t) ** 2)));
  });
  const fin = Array.from({ length: IMAGES_FIN }, () => image(0, ['BIENVENUE']));
  return [...tour, ...fin, texte.accueil(base, st)];
}

const IMAGES_ROULE = 6;
const IMAGES_SAUT = 3;

/** Images du 404 : la bille ralentit, saute hors de l'ovale, le cadre vire au rouge ; la dernière est le rendu final. */
export function imagesNonTrouve(chemin: string, suggestion: string | null, base: string, st: Style): string[] {
  const image = (bille: number, sortie: boolean, couleur?: number) =>
    texte.cadre('OUPS', roue(st, bille, { sortie }).map((l) => ' '.repeat(18) + l), st, { couleur });
  const roule = Array.from({ length: IMAGES_ROULE }, (_, i) => {
    const t = (i + 1) / IMAGES_ROULE;
    return image(Math.round(20 * (1 - (1 - t) ** 2)), false);
  });
  const saut = Array.from({ length: IMAGES_SAUT }, (_, i) => image(0, true, i === 0 ? undefined : 196));
  return [...roule, ...saut, texte.nonTrouve(chemin, suggestion, base, st)];
}
