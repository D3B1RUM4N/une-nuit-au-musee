// Événements de jeu envoyés à l'instance Umami de l'équipe (sans cookie).
// Jamais d'identifiant de partie, de texte saisi ni de donnée personnelle.
// Toute nouveauté ici doit être reportée dans mentions-legales.html et docs/rgpd-brouillon.md.
import type { Fin, NomJeu, TypeCaisse, Rarete } from '@musee/shared';

interface Evenements {
  'partie-commencee': Record<string, never>;
  'caisse-ouverte': { type: TypeCaisse; nouveaux: number };
  pari: { jeu: NomJeu; resultat: 'gagne' | 'presque' | 'perdu'; souvenirs_mises: number; souvenirs_perdus: number };
  faillite: { souvenirs: number };
  'souvenir-detruit': { rarete: Rarete };
  'fin-de-partie': { issue: Fin; souvenirs: number; paris: number; caisses: number; minutes: number };
}

declare global {
  interface Window {
    umami?: { track: (nom: string, donnees?: object) => unknown };
  }
}

/** Sans effet si Umami est absent, bloqué ou désactivé : le jeu n'en dépend jamais. */
export function mesurer<N extends keyof Evenements>(nom: N, donnees: Evenements[N]): void {
  try {
    window.umami?.track(nom, donnees);
  } catch {
    // La mesure d'audience ne doit pas casser une partie.
  }
}
