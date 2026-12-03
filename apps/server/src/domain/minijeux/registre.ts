import type { NomJeu } from '@musee/shared';
import { ErreurJeu } from '../erreurs.ts';
import type { MiniJeu } from './MiniJeu.ts';
import { Roulette } from './Roulette.ts';
import { MachineASous } from './MachineASous.ts';
import { RoueDeLaFortune } from './RoueDeLaFortune.ts';
import { TicketAGratter } from './TicketAGratter.ts';

/** Registre des mini-jeux : le reste du code ne connaît que l'interface MiniJeu. */
export class RegistreMiniJeux {
  private readonly jeux = new Map<NomJeu, MiniJeu>();

  constructor(jeux: MiniJeu[]) {
    for (const j of jeux) this.jeux.set(j.nom, j);
  }

  get(nom: NomJeu): MiniJeu {
    const jeu = this.jeux.get(nom);
    if (!jeu) throw new ErreurJeu(`Jeu inconnu : ${nom}.`);
    return jeu;
  }

  tous(): MiniJeu[] {
    return [...this.jeux.values()];
  }
}

export const registreParDefaut = (): RegistreMiniJeux =>
  new RegistreMiniJeux([new Roulette(), new MachineASous(), new RoueDeLaFortune(), new TicketAGratter()]);
