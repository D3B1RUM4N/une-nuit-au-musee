// Parties en mémoire. Interface volontairement simple pour pouvoir passer à
// Postgres (DATABASE_URL) plus tard sans toucher au reste du code.
import { randomBytes } from 'node:crypto';
import { creerPartie } from './engine.js';

export function creerStore(catalogue, { dureeMaxMs = 2 * 60 * 60 * 1000 } = {}) {
  const parties = new Map();

  function nettoyer() {
    const limite = Date.now() - dureeMaxMs;
    for (const [id, p] of parties) if (p.debut < limite) parties.delete(id);
  }

  return {
    nouvelle(options = {}) {
      nettoyer();
      let id;
      do id = randomBytes(3).toString('hex'); // 6 caractères, facile à taper dans curl
      while (parties.has(id));
      const partie = creerPartie(catalogue, { id, ...options });
      parties.set(id, partie);
      return partie;
    },
    get(id) {
      return parties.get(id) ?? null;
    },
    // Fin de partie : la télémétrie est effacée (RGPD), on garde le bilan déjà calculé.
    supprimer(id) {
      parties.delete(id);
    },
    taille: () => parties.size,
  };
}
