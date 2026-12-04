// Suggestion de correction d'URL : module pur, sans E/S.
const ID = /^[a-f0-9]{6}$/;
const LONGUEUR_MAX = 60;

function distance(a: string, b: string): number {
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prec[j]! + 1, cur[j - 1]! + 1, prec[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prec = cur;
  }
  return prec[b.length]!;
}

const decouper = (c: string) => c.split('/').filter((x) => x !== '');

/** Segment corrigé et sa distance, ou null si trop éloigné. Ne renvoie que du texte connu. */
type Corrige = { texte: string; d: number };

function corriger(saisi: string, attendu: string, valeurs: Readonly<Record<string, readonly string[]>>) {
  if (attendu === ':id') return ID.test(saisi) ? { texte: saisi, d: 0 } : null;
  const candidats = attendu.startsWith(':') ? (valeurs[attendu] ?? []) : [attendu];
  let meilleur: Corrige | null = null;
  for (const v of candidats) {
    const d = distance(saisi, v);
    if (d <= (v.length < 5 ? 1 : 2) && (!meilleur || d < meilleur.d)) meilleur = { texte: v, d };
  }
  return meilleur;
}

// `chemin` = pathname sans query ni fragment, sans décodage %. '' et '//' donnent '/'.
export function suggerer(
  chemin: string,
  motifs: readonly string[],
  valeurs: Readonly<Record<string, readonly string[]>>,
): string | null {
  const segments = decouper(chemin);
  if (segments.some((x) => x.length > LONGUEUR_MAX)) return null;
  let meilleur: { chemin: string; d: number } | null = null;
  for (const motif of motifs) {
    const attendus = decouper(motif);
    if (attendus.length !== segments.length) continue;
    let total = 0;
    const sortie: string[] = [];
    for (let i = 0; i < attendus.length; i++) {
      const r = corriger(segments[i]!, attendus[i]!, valeurs);
      if (!r) break;
      total += r.d;
      sortie.push(r.texte);
    }
    if (sortie.length !== attendus.length) continue;
    const propre = `/${sortie.join('/')}`;
    if (total === 0 && propre === chemin) return null; // déjà valide
    if (!meilleur || total < meilleur.d) meilleur = { chemin: propre, d: total };
  }
  return meilleur?.chemin ?? null;
}
