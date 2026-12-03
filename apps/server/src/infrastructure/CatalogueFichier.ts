import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { Souvenir } from '@musee/shared';
import type { Catalogue } from '../application/ports.ts';

/** Catalogue lu et validé depuis un fichier JSON (format défini dans @musee/shared). */
export class CatalogueFichier implements Catalogue {
  private readonly souvenirs: readonly Souvenir[];
  constructor(chemin: string) {
    this.souvenirs = z.array(Souvenir).parse(JSON.parse(readFileSync(chemin, 'utf8')));
  }
  tous(): readonly Souvenir[] {
    return this.souvenirs;
  }
}
