import pg from 'pg';
import type { DepotParties } from '../application/ports.ts';
import { Partie, type DependancesPartie, type InstantanePartie } from '../domain/Partie.ts';
import { creerRng } from '../domain/rng.ts';
import { DepotPartiesMemoire } from './DepotPartiesMemoire.ts';

/** Ce que le dépôt attend d'une base : de quoi tester sans serveur Postgres. */
export interface Base {
  query(texte: string, valeurs?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  end?(): Promise<void>;
}

type DependancesRestauration = Pick<DependancesPartie, 'catalogue' | 'config' | 'jeux'>;

/**
 * Parties en mémoire (lecture), recopiées dans Postgres à chaque modification et
 * rechargées au démarrage : un redéploiement ne coupe plus les parties en cours.
 * Prévu pour une seule instance du serveur.
 */
export class DepotPartiesPostgres implements DepotParties {
  /** Écritures en file par partie, pour qu'elles arrivent dans l'ordre. */
  private readonly files = new Map<string, Promise<void>>();

  private constructor(
    private readonly base: Base,
    private readonly memoire: DepotPartiesMemoire,
    private readonly dureeMaxMs: number,
    private readonly avertir: (message: string) => void,
  ) {}

  static async connecter(url: string, d: DependancesRestauration, avertir: (m: string) => void): Promise<DepotPartiesPostgres> {
    const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 3000, query_timeout: 3000 });
    // Sans écouteur, une coupure de la base ferait tomber le serveur.
    pool.on('error', (e) => avertir(`Postgres : ${e.message}`));
    try {
      return await DepotPartiesPostgres.ouvrir(pool, d, avertir);
    } catch (e) {
      await pool.end();
      throw e;
    }
  }

  static async ouvrir(base: Base, d: DependancesRestauration, avertir: (m: string) => void): Promise<DepotPartiesPostgres> {
    const duree = d.config.dureePartieMaxMs;
    await base.query('CREATE TABLE IF NOT EXISTS musee_parties (id text PRIMARY KEY, debut bigint NOT NULL, etat jsonb NOT NULL)');
    await base.query('DELETE FROM musee_parties WHERE debut < $1', [Date.now() - duree]);
    const memoire = new DepotPartiesMemoire(duree);
    const { rows } = await base.query('SELECT etat FROM musee_parties ORDER BY debut');
    for (const ligne of rows) memoire.ajouter(Partie.restaurer({ ...d, rng: creerRng() }, ligne.etat as InstantanePartie));
    return new DepotPartiesPostgres(base, memoire, duree, avertir);
  }

  creer(fabrique: (id: string) => Partie): Partie {
    const partie = this.memoire.creer(fabrique);
    void this.enregistrer(partie);
    return partie;
  }

  trouver(id: string): Partie | null {
    return this.memoire.trouver(id);
  }

  enregistrer(partie: Partie): Promise<void> {
    const i = partie.instantane();
    return this.enFile(i.id, () =>
      this.base.query(
        'INSERT INTO musee_parties (id, debut, etat) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET debut = $2, etat = $3',
        [i.id, i.debut, JSON.stringify(i)],
      ),
    );
  }

  supprimerExpirees(): void {
    this.memoire.supprimerExpirees();
    void this.enFile('', () => this.base.query('DELETE FROM musee_parties WHERE debut < $1', [Date.now() - this.dureeMaxMs]));
  }

  async fermer(): Promise<void> {
    await Promise.all(this.files.values());
    await this.base.end?.();
  }

  private enFile(cle: string, ecriture: () => Promise<unknown>): Promise<void> {
    const suite = (this.files.get(cle) ?? Promise.resolve())
      .then(ecriture)
      .then(() => undefined)
      .catch((e: unknown) => this.avertir(`Postgres : écriture impossible (${e instanceof Error ? e.message : e}).`))
      .finally(() => {
        if (this.files.get(cle) === suite) this.files.delete(cle);
      });
    this.files.set(cle, suite);
    return suite;
  }
}
