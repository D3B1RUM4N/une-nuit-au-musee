import type { Replique } from '@musee/shared';
import type { ContexteCroupier, Croupier } from '../../application/ports.ts';
import type { Evenement, TypeEvenement } from '../../domain/Partie.ts';
import type { ClientClaude } from './ClientClaude.ts';
import { EVENEMENTS_IA, PRIORITE, REPLIQUES, SYSTEME_CROUPIER } from './repliques.ts';

/** Croupier : IA sur les événements clés, répliques écrites sinon ou en repli. */
export class CroupierHybride implements Croupier {
  constructor(
    private readonly claude: ClientClaude,
    private readonly modele: string,
    private readonly delaiMs: number,
    /** Longueurs de série où l'IA est appelée (voir config.ts). */
    private readonly paliersSerie: readonly number[],
    private readonly aleatoire: () => number = Math.random,
  ) {}

  /** Réplique écrite au hasard, jamais deux fois de suite la même. */
  private ecrite(type: TypeEvenement, precedente: unknown): string {
    const toutes = REPLIQUES[type] ?? REPLIQUES.perte!;
    const liste = toutes.length > 1 ? toutes.filter((r) => r !== precedente) : toutes;
    return liste[Math.floor(this.aleatoire() * liste.length)]!;
  }

  /** Message court pour économiser les tokens : une ligne « clé: valeur », puis la réplique à ne pas répéter. */
  private message(type: TypeEvenement, contexte: ContexteCroupier): string {
    const { replique: _r, precedente, ...reste } = contexte;
    const ligne = Object.entries(reste).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}: ${v}`).join(' | ');
    return `Événement : ${type}. ${ligne}${precedente ? `\nTa réplique précédente, à ne pas répéter : « ${precedente} »` : ''}`;
  }

  async replique(evenements: Evenement[], contexte: ContexteCroupier, { ia = true } = {}): Promise<Replique> {
    const types = new Set(evenements.map((e) => e.type));
    const type = PRIORITE.find((t) => types.has(t)) ?? 'perte';
    // Pour limiter les appels : une série n'appelle l'IA qu'à ses paliers, l'acharnement qu'au premier d'une suite.
    const e = evenements.find((x) => x.type === type);
    const auPalier = type.startsWith('serie_') ? this.paliersSerie.includes(Number(e?.longueur)) : type !== 'acharnement' || e?.premier === true;
    const eligible = EVENEMENTS_IA.has(type) && auPalier && this.claude.actif;
    if (ia && eligible) {
      const texte = await this.claude.appeler({
        systeme: SYSTEME_CROUPIER, message: this.message(type, contexte),
        modele: this.modele, maxTokens: 60, delaiMs: this.delaiMs,
      });
      if (texte) return { type, texte, source: 'ia' };
    }
    // Une réplique propre au souvenir (écrite par l'équipe) passe avant les génériques.
    if ((type === 'caisse' || type === 'caisse_rare') && typeof contexte.replique === 'string') {
      return { type, texte: contexte.replique, source: 'ecrite', iaPossible: !ia && eligible };
    }
    return { type, texte: this.ecrite(type, contexte.precedente), source: 'ecrite', iaPossible: !ia && eligible };
  }
}
