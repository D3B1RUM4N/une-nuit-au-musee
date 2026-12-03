// Rendu texte pour curl : 80 colonnes max, text/plain.
const L = 78;

export function couper(texte, largeur = L) {
  const lignes = [];
  for (const para of String(texte).split('\n')) {
    if (para.length <= largeur) { lignes.push(para); continue; }
    let ligne = '';
    for (const mot of para.split(' ')) {
      if ((ligne + ' ' + mot).trim().length > largeur) {
        lignes.push(ligne);
        ligne = mot;
      } else ligne = (ligne ? ligne + ' ' : '') + mot;
    }
    lignes.push(ligne);
  }
  return lignes;
}

function cadre(titre, corps) {
  const haut = `+${'-'.repeat(L)}+`;
  const t = ` ${titre} `;
  const g = Math.floor((L - t.length) / 2);
  const out = [`+${'='.repeat(g)}${t}${'='.repeat(L - g - t.length)}+`];
  for (const l of corps.flatMap((c) => couper(c, L - 2))) out.push(`| ${l.padEnd(L - 2)} |`);
  out.push(haut);
  return out.join('\n') + '\n';
}

const barre = (n, total, largeur = 40) => {
  const plein = Math.round((n / total) * largeur);
  return `[${'#'.repeat(plein)}${'.'.repeat(largeur - plein)}] ${n}/${total}`;
};

const SIGLES = { commun: 'c', rare: 'R', epique: 'E', legendaire: 'L' };

function croupier(r) {
  return r ? ['', `CROUPIER > « ${r.texte} »`] : [];
}

export function aide(base, id) {
  const p = `curl -sL "${base}/p/${id}`;
  return [
    '',
    'COMMANDES',
    `  ${p}"                       état du musée`,
    `  ${p}/caisses"               catalogue des caisses`,
    `  ${p}/caisse/bronze"         ouvrir une caisse (bronze, argent, or)`,
    `  ${p}/jouer/roulette?mise=50&couleur=rouge"`,
    `  ${p}/jouer/machine?mise=50"    (aussi : roue, grattage)`,
    `  ${p}/jouer/roulette?souvenirs=ID1,ID2&couleur=noir"   miser des souvenirs`,
    `  ${p}/arreter"               arrêter et partir`,
  ];
}

export function accueil(base) {
  return cadre('UNE NUIT AU MUSÉE — 2046', [
    "En 2046, les souvenirs de l'humanité (2026-2046) se sont effacés. Reconstitue le musée en ouvrant des caisses... et en jouant au casino du croupier holographique.",
    '',
    'Jeu sérieux sur les mécanismes d\'addiction aux jeux d\'argent. Aucun argent réel.',
    '',
    `Commencer :   curl -sL "${base}/nouvelle"`,
    `La vérité :   curl -sL "${base}/verite"`,
  ]);
}

export function etatTexte(e, catalogue, base) {
  const grille = [];
  let ligne = '';
  catalogue.forEach((s, i) => {
    ligne += e.musee.includes(s.id) ? `[${SIGLES[s.rarete]}]` : '[ ]';
    if ((i + 1) % 20 === 0) { grille.push(ligne); ligne = ''; }
  });
  if (ligne) grille.push(ligne);
  const possedes = catalogue.filter((s) => e.musee.includes(s.id));
  return cadre(`PARTIE ${e.id}`, [
    `Neurones : ${e.neurones}      Valeur du musée : ${e.valeurMusee}`,
    `Musée    : ${barre(e.progression.obtenus, e.progression.total)}`,
    '',
    ...grille,
    '(c commun, R rare, E épique, L légendaire, [ ] emplacement vide)',
    ...(possedes.length ? ['', 'TES SOUVENIRS (id : titre, valeur)', ...possedes.map((s) => `  ${s.id} : ${s.titre} (${s.valeur})`)] : []),
    ...(e.faillite ? ['', `!! Moins de ${e.miseMin} neurones : seule une mise de souvenirs te permet de continuer.`] : []),
    ...(e.fin ? ['', `PARTIE TERMINÉE (${e.fin}) : curl -sL "${base}/p/${e.id}/fin"`] : aide(base, e.id)),
  ]);
}

export function caissesTexte(config) {
  return cadre('BOUTIQUE', Object.entries(config.caisses).map(([type, c]) =>
    `${type.padEnd(8)} ${c.nom.padEnd(16)} ${String(c.prix).padStart(5)} neurones   ${c.quantite ?? 1} souvenir(s)`));
}

export function caisseTexte(r, e, base, replique) {
  const s = r.souvenir;
  return cadre(`CAISSE ${r.caisse.toUpperCase()}`, [
    `... ${r.defilement.slice(-4).join(' ... ')} ...`,
    '',
    ...String(s.ascii ?? '').split('\n'),
    `>> ${s.titre} (${s.annee}) — ${s.rarete.toUpperCase()}, ${s.valeur} neurones`,
    s.description,
    ...(r.tirages.length > 1
      ? ['', `CONTENU DE LA CAISSE (${r.tirages.length} souvenirs)`, ...r.tirages.map((t) =>
        `  ${t.doublon ? 'doublon' : 'NOUVEAU'}  ${t.souvenir.titre} (${t.souvenir.rarete})${t.doublon ? ` +${t.remboursement}` : ''}`)]
      : [r.doublon ? `DOUBLON : détruit, remboursé ${r.remboursement} neurones.` : 'NOUVEAU ! Ajouté au musée.']),
    ...(r.tirages.some((t) => t.garanti) ? ['(garantie anti-doublons activée)'] : []),
    ...croupier(replique),
    '',
    `Neurones : ${e.neurones}   Musée : ${barre(e.progression.obtenus, e.progression.total, 20)}`,
    `Suite : curl -sL "${base}/p/${e.id}"`,
  ]);
}

function detailsJeu(r) {
  const d = r.details;
  switch (r.jeu) {
    case 'roulette': return [`La bille tombe sur ${d.numero} ${d.tombe.toUpperCase()} (tu avais ${d.couleur}).`];
    case 'machine': return [`  [ ${d.rouleaux.map((s) => s.padEnd(7)).join(' | ')} ]`];
    case 'roue': return [`La roue s'arrête sur x${d.segments[d.index]}.`];
    case 'grattage': return [0, 1, 2].map((l) => `  ${d.grille.slice(l * 3, l * 3 + 3).map((s) => s.padEnd(4)).join(' ')}`);
    default: return [];
  }
}

export function jeuTexte(r, e, base, replique) {
  return cadre(r.jeu.toUpperCase(), [
    `Mise : ${r.mise} neurones${r.souvenirs.length ? ` + ${r.souvenirs.length} souvenir(s)` : ''} = ${r.total}`,
    '',
    ...detailsJeu(r),
    '',
    r.gagne ? `GAGNÉ ! x${r.multiplicateur} : +${r.gain} neurones.` : r.gain > 0 ? `Retour de ${r.gain} neurones (x${r.multiplicateur}).` : r.presque ? 'PERDU... à un cheveu !' : 'PERDU.',
    ...(r.recuperes.length ? [`Souvenirs récupérés : ${r.recuperes.join(', ')}`] : []),
    ...(r.perdus.length ? [`Souvenirs PERDUS : ${r.perdus.join(', ')}`] : []),
    ...croupier(replique),
    '',
    `Neurones : ${e.neurones}   Musée : ${barre(e.progression.obtenus, e.progression.total, 20)}`,
    e.fin ? `PARTIE TERMINÉE : curl -sL "${base}/p/${e.id}/fin"` : `Suite : curl -sL "${base}/p/${e.id}"`,
  ]);
}

export function veriteTexte(v) {
  const pct = (x) => `${Math.round(x * 1000) / 10} %`.padStart(7);
  return cadre('ÉCRAN DE VÉRITÉ', [
    'Ce que le casino ne te disait pas.',
    '',
    'CAISSES          prix   commun   rare  épique  légend.  valeur moy.',
    ...v.caisses.map((c) => `${c.nom.padEnd(14)} ${String(c.prix).padStart(5)} ${pct(c.probas.commun)}${pct(c.probas.rare)}${pct(c.probas.epique)}${pct(c.probas.legendaire)}   ${String(c.valeurMoyenne).padStart(5)}`),
    '',
    'Coût moyen pour compléter le musée en n\'achetant qu\'un type de caisse :',
    ...v.caisses.map((c) => `  ${c.nom.padEnd(14)} ${String(c.coutMoyenCollection).padStart(7)} neurones`),
    `  (capital de départ : ${v.capitalInitial} ; valeur du musée complet : ${v.valeurCollection})`,
    '',
    'RETOUR AU JOUEUR : pour 100 neurones misés, en moyenne tu récupères',
    ...Object.entries(v.retourAuJoueur).map(([j, r]) => `  ${j.padEnd(10)} ${r} neurones`),
    'Plus tu joues longtemps, plus tu es sûr de perdre : la maison gagne toujours.',
    '',
    `Besoin d'en parler ? ${v.aide}`,
  ]);
}

export function finTexte(bilan, v) {
  const r = bilan.resume;
  const titre = { victoire: 'VICTOIRE — MUSÉE COMPLET', defaite: 'GAME OVER — TOUT EST PERDU', abandon: 'TU AS ARRÊTÉ' }[r.fin] ?? 'FIN';
  return cadre(titre, [
    `Durée : ${Math.round(r.dureeSecondes / 60)} min   Paris : ${r.paris}   Caisses : ${r.caisses}`,
    `Souvenirs : ${r.souvenirs}/${r.totalSouvenirs}   Neurones restants : ${r.soldeFinal}`,
    `Souvenirs misés : ${r.souvenirsMises}   perdus : ${r.souvenirsPerdus}   Acharnement : ${r.acharnement}`,
    '',
    'BILAN DE L\'ANALYSTE',
    bilan.analyse.texte,
  ]) + veriteTexte(v);
}

export function erreurTexte(message) {
  return cadre('OUPS', [message]);
}
