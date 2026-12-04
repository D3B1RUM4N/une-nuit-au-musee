import type { Classement, LigneClassement } from '../application/ports.ts';

/** Ordre du Hall of Fame : record, puis musée, puis le premier arrivé. */
export const avant = (a: LigneClassement, b: LigneClassement): number =>
  b.neurones - a.neurones || b.souvenirs - a.souvenirs || a.quand - b.quand;

/** Hall of Fame en mémoire, borné, et vidé des lignes plus vieilles que `conservationMs`. */
export class ClassementMemoire implements Classement {
  private readonly lignes = new Map<string, LigneClassement>();
  constructor(
    private readonly conservationMs: number,
    private readonly maxLignes = 1000,
  ) {}

  noter(l: LigneClassement): void {
    const avantNote = this.lignes.get(l.partie);
    // Le record ne baisse jamais ; le musée affiché suit la partie.
    if (avantNote && avantNote.neurones >= l.neurones) {
      avantNote.souvenirs = l.souvenirs;
      return;
    }
    this.lignes.set(l.partie, { ...l });
    if (this.lignes.size > this.maxLignes) {
      const derniere = [...this.lignes.values()].sort(avant).at(-1)!;
      this.lignes.delete(derniere.partie);
    }
  }

  /** Copie d'une ligne relue (restauration depuis Postgres). */
  ajouter(l: LigneClassement): void {
    this.lignes.set(l.partie, { ...l });
  }

  ligne(partie: string): LigneClassement | undefined {
    return this.lignes.get(partie);
  }

  meilleurs(n: number): LigneClassement[] {
    return [...this.lignes.values()].sort(avant).slice(0, n).map((l) => ({ ...l }));
  }

  supprimerAnciennes(): void {
    const limite = Date.now() - this.conservationMs;
    for (const [id, l] of this.lignes) if (l.quand < limite) this.lignes.delete(id);
  }
}
