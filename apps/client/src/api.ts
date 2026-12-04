// Client HTTP typé par le contrat partagé (@musee/shared).
import type { EntreeClassement, EtatPartie, InfoCaisse, NomJeu, Replique, ResultatCaisse, ResultatDestruction, ResultatFin, ResultatJeu, Souvenir, TypeCaisse, TypePari } from '@musee/shared';

async function requete<T>(chemin: string, corps?: unknown): Promise<T> {
  const rep = await fetch(chemin, {
    method: corps === undefined ? 'GET' : 'POST',
    headers: { accept: 'application/json', ...(corps === undefined ? {} : { 'content-type': 'application/json' }) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const json = (await rep.json()) as T & { erreur?: string };
  if (!rep.ok) throw new Error(json.erreur ?? 'Erreur');
  return json;
}

export const api = {
  souvenirs: () => requete<Souvenir[]>('/souvenirs'),
  nouvelle: (nom?: string) => requete<EtatPartie & { croupier: Replique }>('/nouvelle', nom ? { nom } : {}),
  classement: () => requete<EntreeClassement[]>('/classement'),
  etat: (id: string) => requete<EtatPartie>(`/p/${id}`),
  caisses: (id: string) => requete<InfoCaisse[]>(`/p/${id}/caisses`),
  ouvrir: (id: string, type: TypeCaisse) => requete<ResultatCaisse>(`/p/${id}/caisse/${type}`, { ia: 'async' }),
  jouer: (id: string, jeu: NomJeu, corps: { mise: number; souvenirs: string[]; pari?: TypePari | undefined; numeros?: number[] | undefined }) =>
    requete<ResultatJeu>(`/p/${id}/jouer/${jeu}`, { ...corps, ia: 'async' }),
  detruire: (id: string, souvenir: string) => requete<ResultatDestruction>(`/p/${id}/detruire/${souvenir}`, {}),
  croupier: (id: string) => requete<{ croupier: Replique | null }>(`/p/${id}/croupier`),
  arreter: (id: string) => requete<ResultatFin>(`/p/${id}/arreter`, {}),
  fin: (id: string) => requete<ResultatFin>(`/p/${id}/fin`),
};
