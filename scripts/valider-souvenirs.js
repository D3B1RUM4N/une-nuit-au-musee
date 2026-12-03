// Vérifie server/data/souvenirs.json (ou le fichier passé en argument).
// Usage : node scripts/valider-souvenirs.js [chemin]
import { readFileSync } from 'node:fs';

export const VALEURS = { commun: 50, rare: 150, epique: 400, legendaire: 1000 };
export const REPARTITION = { commun: 20, rare: 12, epique: 6, legendaire: 2 };
const CATEGORIES = ['exploit', 'decouverte', 'invention', 'culture', 'meme'];

export function valider(liste) {
  const erreurs = [];
  if (!Array.isArray(liste)) return ['Le fichier doit contenir une liste [ ... ].'];
  const ids = new Set();
  const compte = { commun: 0, rare: 0, epique: 0, legendaire: 0 };
  liste.forEach((s, i) => {
    const ou = `souvenir ${i + 1} (${s?.id ?? 'sans id'})`;
    if (!/^[a-z0-9-]+$/.test(s.id ?? '')) erreurs.push(`${ou} : id en minuscules, chiffres et tirets.`);
    if (ids.has(s.id)) erreurs.push(`${ou} : id en double.`);
    ids.add(s.id);
    if (!s.titre || s.titre.length > 60) erreurs.push(`${ou} : titre requis, 60 caractères max.`);
    if (!Number.isInteger(s.annee) || s.annee < 2026 || s.annee > 2046) erreurs.push(`${ou} : annee entre 2026 et 2046.`);
    if (!CATEGORIES.includes(s.categorie)) erreurs.push(`${ou} : categorie parmi ${CATEGORIES.join(', ')}.`);
    if (!(s.rarete in VALEURS)) erreurs.push(`${ou} : rarete parmi ${Object.keys(VALEURS).join(', ')}.`);
    else {
      compte[s.rarete]++;
      if (s.valeur !== VALEURS[s.rarete]) erreurs.push(`${ou} : valeur ${VALEURS[s.rarete]} attendue pour ${s.rarete}.`);
    }
    if (!s.description || s.description.length > 280) erreurs.push(`${ou} : description requise, 280 caractères max.`);
    if (!s.replique_croupier) erreurs.push(`${ou} : replique_croupier requise.`);
    if (typeof s.image !== 'string') erreurs.push(`${ou} : image (chemin local) requise.`);
    else if (/^https?:/.test(s.image)) erreurs.push(`${ou} : image doit être un fichier local (RGPD : pas de ressource tierce).`);
    const lignes = String(s.ascii ?? '').split('\n');
    if (lignes.length > 10 || lignes.some((l) => l.length > 40)) erreurs.push(`${ou} : ascii 10 lignes × 40 colonnes max.`);
  });
  for (const [r, n] of Object.entries(REPARTITION)) {
    if (compte[r] !== n) erreurs.push(`Répartition : ${n} ${r} attendus, ${compte[r]} trouvés.`);
  }
  return erreurs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const chemin = process.argv[2] ?? new URL('../server/data/souvenirs.json', import.meta.url).pathname;
  const erreurs = valider(JSON.parse(readFileSync(chemin, 'utf8')));
  if (erreurs.length) {
    console.error(`${erreurs.length} erreur(s) :\n- ${erreurs.join('\n- ')}`);
    process.exit(1);
  }
  console.log('souvenirs.json valide.');
}
