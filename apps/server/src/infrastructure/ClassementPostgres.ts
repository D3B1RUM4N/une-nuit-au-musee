import pg from 'pg';
import type { Classement, LigneClassement } from '../application/ports.ts';
import { ClassementMemoire } from './ClassementMemoire.ts';
import type { Base } from './DepotPartiesPostgres.ts';

/**
 * Hall of Fame en mémoire (lecture), recopié dans Postgres à chaque nouveau record
 * et rechargé au démarrage : un redéploiement ne l'efface pas. Une seule instance.
 */
export class ClassementPostgres implements Classement {
  private file: Promise<void> = Promise.resolve();

  private constructor(
    private readonly base: Base,
    private readonly memoire: ClassementMemoire,
    private readonly conservationMs: number,
    private readonly avertir: (message: string) => void,
  ) {}

  static async connecter(url: string, conservationMs: number, avertir: (m: string) => void): Promise<ClassementPostgres> {
    const pool = new pg.Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 3000, query_timeout: 3000 });
    pool.on('error', (e) => avertir(`Postgres : ${e.message}`));
    try {
      return await ClassementPostgres.ouvrir(pool, conservationMs, avertir);
    } catch (e) {
      await pool.end();
      throw e;
    }
  }

  static async ouvrir(base: Base, conservationMs: number, avertir: (m: string) => void): Promise<ClassementPostgres> {
    await base.query('CREATE TABLE IF NOT EXISTS musee_classement (partie text PRIMARY KEY, nom text NOT NULL, neurones integer NOT NULL, souvenirs integer NOT NULL, quand bigint NOT NULL)');
    await base.query('DELETE FROM musee_classement WHERE quand < $1', [Date.now() - conservationMs]);
    const memoire = new ClassementMemoire(conservationMs);
    const { rows } = await base.query('SELECT partie, nom, neurones, souvenirs, quand FROM musee_classement');
    for (const r of rows) {
      memoire.ajouter({ partie: String(r.partie), nom: String(r.nom), neurones: Number(r.neurones), souvenirs: Number(r.souvenirs), quand: Number(r.quand) });
    }
    return new ClassementPostgres(base, memoire, conservationMs, avertir);
  }

  noter(l: LigneClassement): void {
    this.memoire.noter(l);
    const ligne = this.memoire.ligne(l.partie);
    if (!ligne) return;
    this.enFile(() => this.base.query(
      'INSERT INTO musee_classement (partie, nom, neurones, souvenirs, quand) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (partie) DO UPDATE SET neurones = $3, souvenirs = $4, quand = $5',
      [ligne.partie, ligne.nom, ligne.neurones, ligne.souvenirs, ligne.quand],
    ));
  }

  meilleurs(n: number): LigneClassement[] {
    return this.memoire.meilleurs(n);
  }

  supprimerAnciennes(): void {
    this.memoire.supprimerAnciennes();
    this.enFile(() => this.base.query('DELETE FROM musee_classement WHERE quand < $1', [Date.now() - this.conservationMs]));
  }

  /** Attend la fin des écritures (tests, arrêt). */
  async fermer(): Promise<void> {
    await this.file;
    await this.base.end?.();
  }

  private enFile(ecriture: () => Promise<unknown>): void {
    this.file = this.file
      .then(ecriture)
      .then(() => undefined)
      .catch((e: unknown) => this.avertir(`Postgres : écriture du classement impossible (${e instanceof Error ? e.message : e}).`));
  }
}
