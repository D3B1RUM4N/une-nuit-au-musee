import { randomBytes } from 'node:crypto';
import type { DepotParties } from '../application/ports.ts';
import type { Partie } from '../domain/Partie.ts';

/** Parties en mémoire, supprimées après `dureeMaxMs`. Remplaçable par un dépôt Postgres. */
export class DepotPartiesMemoire implements DepotParties {
  private readonly parties = new Map<string, Partie>();
  constructor(private readonly dureeMaxMs: number) {}

  creer(fabrique: (id: string) => Partie): Partie {
    let id: string;
    do id = randomBytes(3).toString('hex'); // 6 caractères, facile à taper dans curl
    while (this.parties.has(id));
    const partie = fabrique(id);
    this.parties.set(id, partie);
    return partie;
  }

  trouver(id: string): Partie | null {
    return this.parties.get(id) ?? null;
  }

  supprimerExpirees(): void {
    const limite = Date.now() - this.dureeMaxMs;
    for (const [id, p] of this.parties) if (p.debut < limite) this.parties.delete(id);
  }
}
