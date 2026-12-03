// Vérifie data/souvenirs.json (ou le fichier passé en argument) avec le schéma partagé.
// Usage : pnpm valider-souvenirs [chemin]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Souvenir, RARETES } from '@musee/shared';

// Fourchettes de valeur par rareté (bornes incluses) : un souvenir plus rare vaut toujours plus.
const VALEURS = { commun: [50, 99], rare: [100, 249], epique: [250, 499], legendaire: [500, 1000] } as const;
const TOTAL = 40;

const chemin = process.argv[2] ?? join(import.meta.dirname, '../data/souvenirs.json');
const brut: unknown = JSON.parse(readFileSync(chemin, 'utf8'));
const erreurs: string[] = [];
if (!Array.isArray(brut)) erreurs.push('Le fichier doit contenir une liste [ ... ].');
else {
  const ids = new Set<string>();
  const compte = { commun: 0, rare: 0, epique: 0, legendaire: 0 };
  brut.forEach((x, i) => {
    const r = Souvenir.safeParse(x);
    const ou = `souvenir ${i + 1} (${(x as { id?: string })?.id ?? 'sans id'})`;
    if (!r.success) return void erreurs.push(...r.error.issues.map((e) => `${ou} : ${e.path.join('.')} : ${e.message}`));
    const s = r.data;
    if (ids.has(s.id)) erreurs.push(`${ou} : id en double.`);
    ids.add(s.id);
    compte[s.rarete]++;
    const [min, max] = VALEURS[s.rarete];
    if (s.valeur < min || s.valeur > max) erreurs.push(`${ou} : valeur entre ${min} et ${max} attendue pour ${s.rarete}.`);
  });
  if (brut.length !== TOTAL) erreurs.push(`${TOTAL} souvenirs attendus (le mur du musée), ${brut.length} trouvés.`);
  for (const r of RARETES) if (!compte[r]) erreurs.push(`Aucun souvenir de rareté ${r} : les caisses en ont besoin.`);
}
if (erreurs.length) {
  console.error(`${erreurs.length} erreur(s) :\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}
console.log('souvenirs.json valide.');
