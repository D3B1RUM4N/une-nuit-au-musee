import type { Writable } from 'node:stream';

export const DUREE_ANIM_MS = 2000;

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
