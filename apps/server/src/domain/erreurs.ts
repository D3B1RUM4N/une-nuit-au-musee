export type CodeErreur = 'action_invalide' | 'partie_finie' | 'solde_insuffisant' | 'mise_trop_faible' | 'introuvable' | 'confirmation_requise';

/** Erreur métier : action refusée par les règles du jeu (renvoyée en 400/404). */
export class ErreurJeu extends Error {
  readonly code: CodeErreur;
  constructor(message: string, code: CodeErreur = 'action_invalide') {
    super(message);
    this.code = code;
  }
}
