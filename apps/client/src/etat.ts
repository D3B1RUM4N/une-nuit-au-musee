import type { EtatPartie, Rarete, Souvenir } from '@musee/shared';

/** État du client : la partie vient toujours du serveur, jamais calculée ici. */
export const etat: { partie: EtatPartie | null; catalogue: Souvenir[]; calme: boolean } = {
  partie: null,
  catalogue: [],
  calme: matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export const RARETE_COULEUR: Record<Rarete, number> = { commun: 0xaeb2b8, rare: 0x3f6fb5, epique: 0x8d559f, legendaire: 0xd9a932 };
export const RARETE_NOM: Record<Rarete, string> = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire' };

export const echapper = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function $<T extends HTMLElement = HTMLElement>(selecteur: string): T {
  const el = document.querySelector<T>(selecteur);
  if (!el) throw new Error(`Élément introuvable : ${selecteur}`);
  return el;
}

/** Attente raccourcie quand le joueur a demandé moins d'effets. */
export const attendre = (ms: number) => new Promise<void>((ok) => setTimeout(ok, etat.calme ? Math.min(ms, 30) : ms));
