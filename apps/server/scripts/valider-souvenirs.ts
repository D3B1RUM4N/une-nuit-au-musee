// Vérifie data/souvenirs.json (ou le fichier passé en argument) avec le schéma partagé.
// Usage : pnpm valider-souvenirs [chemin]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Souvenir, RARETES } from '@musee/shared';

const VALEURS = { commun: 50, rare: 150, epique: 400, legendaire: 1000 } as const;
const REPARTITION = { commun: 20, rare: 12, epique: 6, legendaire: 2 } as const;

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
    if (s.valeur !== VALEURS[s.rarete]) erreurs.push(`${ou} : valeur ${VALEURS[s.rarete]} attendue pour ${s.rarete}.`);
  });
  for (const r of RARETES) if (compte[r] !== REPARTITION[r]) erreurs.push(`Répartition : ${REPARTITION[r]} ${r} attendus, ${compte[r]} trouvés.`);
}
if (erreurs.length) {
  console.error(`${erreurs.length} erreur(s) :\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}
console.log('souvenirs.json valide.');
