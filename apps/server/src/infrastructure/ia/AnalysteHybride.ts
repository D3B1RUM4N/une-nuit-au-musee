import type { Bilan, ResumePartie } from '@musee/shared';
import type { Analyste } from '../../application/ports.ts';
import { AIDE } from '../../domain/verite.ts';
import type { ClientClaude } from './ClientClaude.ts';
import { SYSTEME_ANALYSTE } from './repliques.ts';

/** Bilan écrit, toujours disponible. */
export function bilanEcrit(r: ResumePartie): string {
  const p: string[] = [`Tu as fait ${r.paris} paris et ouvert ${r.caisses} caisses en ${Math.max(1, Math.round(r.dureeSecondes / 60))} minute(s).`];
  p.push(r.tauxPriseDeRisque >= 40
    ? `Tu misais en moyenne ${r.tauxPriseDeRisque} % de ce que tu possédais : c'est une prise de risque très élevée.`
    : `Tu misais en moyenne ${r.tauxPriseDeRisque} % de ce que tu possédais.`);
  if (r.acharnement > 0) p.push(`${r.acharnement} fois, tu as augmenté ta mise juste après une perte : c'est le réflexe de « se refaire », que les casinos savent exploiter.`);
  if (r.souvenirsMises > 0) p.push(`Tu as mis en jeu ${r.souvenirsMises} souvenir(s) et en as perdu ${r.souvenirsPerdus}.`);
  if (r.abandonVolontaire) p.push("Tu as choisi d'arrêter : c'est la seule stratégie gagnante face à un jeu conçu pour que la maison gagne.");
  p.push(`Dans la vraie vie, si le jeu prend trop de place : ${AIDE}.`);
  return p.join(' ');
}

/** Analyste : un seul appel IA en fin de partie, bilan écrit en repli. */
export class AnalysteHybride implements Analyste {
  constructor(private readonly claude: ClientClaude, private readonly modele: string) {}

  async analyser(resume: ResumePartie): Promise<Bilan['analyse']> {
    const texte = await this.claude.appeler({
      systeme: SYSTEME_ANALYSTE, message: `Statistiques de la partie : ${JSON.stringify(resume)}`,
      modele: this.modele, maxTokens: 400, delaiMs: 8000,
    });
    return texte ? { texte, source: 'ia' } : { texte: bilanEcrit(resume), source: 'ecrite' };
  }
}
