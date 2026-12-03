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
    private readonly aleatoire: () => number = Math.random,
  ) {}

  private ecrite(type: TypeEvenement): string {
    const liste = REPLIQUES[type] ?? REPLIQUES.perte!;
    return liste[Math.floor(this.aleatoire() * liste.length)]!;
  }

  async replique(evenements: Evenement[], contexte: ContexteCroupier, { ia = true } = {}): Promise<Replique> {
    const types = new Set(evenements.map((e) => e.type));
    const type = PRIORITE.find((t) => types.has(t)) ?? 'perte';
    const eligible = EVENEMENTS_IA.has(type) && this.claude.actif;
    if (ia && eligible) {
      const texte = await this.claude.appeler({
        systeme: SYSTEME_CROUPIER, message: `Événement : ${type}. Contexte : ${JSON.stringify(contexte)}`,
        modele: this.modele, maxTokens: 80, delaiMs: this.delaiMs,
      });
      if (texte) return { type, texte, source: 'ia' };
    }
    // Une réplique propre au souvenir (écrite par l'équipe) passe avant les génériques.
    if ((type === 'caisse' || type === 'caisse_rare') && typeof contexte.replique === 'string') {
      return { type, texte: contexte.replique, source: 'ecrite', iaPossible: !ia && eligible };
    }
    return { type, texte: this.ecrite(type), source: 'ecrite', iaPossible: !ia && eligible };
  }
}
