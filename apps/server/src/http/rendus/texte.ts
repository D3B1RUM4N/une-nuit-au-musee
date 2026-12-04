// Rendu texte pour curl : 80 colonnes max, text/plain. Mêmes données que le JSON.
import { couleurDe } from '@musee/shared';
import type { EntreeClassement, EtatPartie, Rarete, InfoCaisse, Replique, ResultatCaisse, ResultatDestruction, ResultatFin, ResultatJeu, Souvenir, Verite } from '@musee/shared';
import type { TirCasse } from '../../domain/casse.ts';
import { roueCentree } from './roulette.ts';
import { COULEUR_RARETE, degrade, largeur, peindre, peindre256, rarete, type Style } from './style.ts';

const L = 78;
const SIGLES = { commun: 'c', rare: 'R', epique: 'E', legendaire: 'L' } as const;

export function couper(texte: string, max = L): string[] {
  const lignes: string[] = [];
  for (const para of texte.split('\n')) {
    if (largeur(para) <= max) { lignes.push(para); continue; }
    let ligne = '';
    for (const mot of para.split(' ')) {
      if (largeur((ligne + ' ' + mot).trim()) > max) { lignes.push(ligne); ligne = mot; }
      else ligne = (ligne ? ligne + ' ' : '') + mot;
    }
    lignes.push(ligne);
  }
  return lignes;
}

export type OptionsCadre = { rarete?: Rarete; couleur?: number; flash?: boolean };

const DEGRADE_TITRE = [75, 111, 147, 183, 219];

export function cadre(titre: string, corps: string[], st: Style, opt: OptionsCadre = {}): string {
  const tronque = titre.length > L - 2 ? titre.slice(0, L - 3) + '…' : titre;
  const t = ` ${tronque} `;
  const g = Math.floor((L - t.length) / 2);
  const d = g + t.length;
  // Chaque ligne : bordure peinte à part, contenu intact, donc pas d'interférence avec les SGR du contenu.
  const [hg, hd, bg, bd, h, b, v] = opt.rarete === 'legendaire' && st.ansi
    ? ['╔', '╗', '╚', '╝', '═', '═', '║']
    : st.ansi ? ['╭', '╮', '╰', '╯', '─', '─', '│'] : ['+', '+', '+', '+', '=', '-', '|'];
  const n = opt.flash ? 231 : opt.couleur ?? (opt.rarete ? COULEUR_RARETE[opt.rarete] : 244);
  const bord = (x: string) => peindre256(st, n, x);
  const out = [bord(`${hg}${h.repeat(g)}`) + degrade(st, t, DEGRADE_TITRE) + bord(`${h.repeat(L - d)}${hd}`)];
  // Une couleur ouverte sur une ligne coupée est refermée, puis rouverte à la ligne suivante.
  let ouvert = '';
  for (let l of corps.flatMap((c) => couper(c, L - 2))) {
    l = ouvert + l;
    ouvert = [...l.matchAll(/\x1b\[[0-9;]*m/g)].map((m) => m[0]).at(-1)?.replace(/^\x1b\[0m$/, '') ?? '';
    if (ouvert) l += '\x1b[0m';
    out.push(`${bord(v)} ${l}${' '.repeat(Math.max(0, L - 2 - largeur(l)))} ${bord(v)}`);
  }
  out.push(bord(`${bg}${b.repeat(L)}${bd}`));
  return out.join('\n') + '\n';
}

const barre = (n: number, total: number, long = 40) => {
  const plein = Math.round((n / total) * long);
  return `[${'#'.repeat(plein)}${'.'.repeat(long - plein)}] ${n}/${total}`;
};
const croupier = (r: Replique | null, st: Style) =>
  r ? ['', ...couper(`CROUPIER > « ${r.texte} »`, L - 2).map((l) => peindre(st, 'italique', l))] : [];
const suite = (e: { id: string; fin?: unknown }, base: string) =>
  e.fin ? `PARTIE TERMINÉE : curl -sL "${base}/p/${e.id}/fin"` : `Suite : curl -sL "${base}/p/${e.id}"`;

function aide(base: string, id: string, st: Style): string[] {
  return [
    '', 'COMMANDES (copie d\'abord la ligne P=... dans ton terminal)',
    `  P="${base}/p/${id}"`,
    '  curl -sL "$P"                                  état du musée',
    '  curl -sL "$P/caisses"                          catalogue des caisses',
    '  curl -sL "$P/caisse/bronze"                    ouvrir une caisse',
    '  curl -sL "$P/jouer/roulette?mise=50&pari=rouge"   ou noir, pair, passe…',
    '  curl -sL "$P/jouer/roulette?mise=20&pari=plein&numeros=17"',
    `  curl -sL "${base}/roulette"            tous les paris et le tapis`,
    '  curl -sL "$P/jouer/machine?mise=50"            aussi : roue, grattage',
    '  curl -sL "$P/jouer/roue?souvenirs=ID1,ID2"     miser des souvenirs',
    '  curl -sL "$P/detruire/ID"                     casser un souvenir (½ valeur)',
    '  curl -sL "$P/arreter"                          arrêter et partir',
    '', 'Vois ta partie dans le navigateur :', `  ${base}/?partie=${id}`,
    ...(st.ansi ? ['  Vers un fichier ou un tuyau : ajoute ?ansi=0&anim=0 à l\'URL.'] : []),
  ];
}

export function accueil(base: string, st: Style): string {
  return cadre('UNE NUIT AU MUSÉE · 2046', [
    "2046 : l'humanité a perdu ses souvenirs (2026-2046). Reconstitue le musée.",
    'Ouvre des caisses et joue au casino du croupier IA pour le remplir.',
    "Jeu sérieux sur l'addiction aux jeux d'argent. Aucun argent réel.",
    '', `SITE="${base}"`,
    'curl -sL "$SITE/nouvelle"                créer une partie (donne <id>)',
    'curl -sL "$SITE/p/<id>/caisses"          les caisses, puis /caisse/bronze',
    'curl -sL "$SITE/p/<id>/jouer/roulette?mise=50&pari=rouge"',
    'curl -sL "$SITE/verite"                  la vérité sur les probabilités',
    'curl -sL "$SITE/classement"              le Hall of Fame',
    'curl -sL "$SITE/souvenirs"               le catalogue des souvenirs',
    'curl -sL "$SITE/casse-briques?angle=70&force=8" le casse-briques',
    ...(st.ansi ? ['', 'Vers un fichier ou un tuyau : ajoute ?ansi=0&anim=0 à l\'URL.'] : []),
  ], st);
}

export function etat(e: EtatPartie, catalogue: readonly Souvenir[], base: string, replique: Replique | null, st: Style): string {
  const grille: string[] = [];
  let ligne = '';
  catalogue.forEach((s, i) => {
    ligne += e.musee.includes(s.id) ? rarete(st, s.rarete, `[${SIGLES[s.rarete]}]`) : '[ ]';
    if ((i + 1) % 20 === 0) { grille.push(ligne); ligne = ''; }
  });
  if (ligne) grille.push(ligne);
  const possedes = catalogue.filter((s) => e.musee.includes(s.id));
  return cadre(`PARTIE ${e.id}`, [
    `Neurones : ${e.neurones}      Valeur du musée : ${e.valeurMusee}`,
    `Musée    : ${barre(e.progression.obtenus, e.progression.total)}`,
    '', ...grille, '(c commun, R rare, E épique, L légendaire, [ ] emplacement vide)',
    ...(possedes.length ? ['', 'TES SOUVENIRS (id : titre, valeur)', ...possedes.map((s) => `  ${s.id} : ${rarete(st, s.rarete, s.titre)} (${s.valeur})`)] : []),
    ...(e.faillite ? ['', `!! Moins de ${e.miseMin} neurones : seule une mise de souvenirs te permet de continuer.`] : []),
    ...croupier(replique, st),
    ...(e.fin ? ['', `PARTIE TERMINÉE (${e.fin}) :`, `  curl -sL "${base}/p/${e.id}/fin"`] : aide(base, e.id, st)),
  ], st);
}

export function caisses(liste: InfoCaisse[], st: Style): string {
  return cadre('BOUTIQUE', liste.map((c) =>
    `${c.type.padEnd(8)} ${c.nom.padEnd(16)} ${String(c.prix).padStart(5)} neurones   ${c.quantite} souvenir(s)   légendaire ${Math.round(c.probas.legendaire * 100)} %`), st);
}

/** Casse-mémoire : un souvenir cassé et revendu. */
export function destruction(r: ResultatDestruction, base: string, st: Style): string {
  const e = r.etat;
  return cadre('CASSE-MÉMOIRE', [
    rarete(st, r.souvenir.rarete, `CRAC ! « ${r.souvenir.titre} » quitte ton musée pour toujours.`),
    `Revendu ${r.gain} neurones (la moitié de sa valeur, ${r.souvenir.valeur}).`,
    ...croupier(r.croupier, st), '',
    `Neurones : ${e.neurones}   Musée : ${barre(e.progression.obtenus, e.progression.total, 20)}`,
    suite(e, base),
  ], st);
}

/** Le tapis et les paris de la roulette, pour jouer au terminal. */
export function tapisRoulette(base: string, st: Style): string {
  const c = (n: number) => {
    const t = String(n).padStart(2);
    return couleurDe(n) === 'rouge' ? peindre(st, 'rouge', t) : t;
  };
  const rang = (k: number) => `   | ${Array.from({ length: 12 }, (_, i) => c(3 * i + k)).join(' ')} | 2:1 (colonne ${k})`;
  return cadre('ROULETTE EUROPÉENNE', [
    '   +-------------------------------------+',
    rang(3), '  0| ' + ' '.repeat(36) + '|', rang(2), '   |' + ' '.repeat(37) + '|', rang(1),
    '   +-------------------------------------+',
    '     douzaine 1  |  douzaine 2  |  douzaine 3', '',
    'PARI          NUMÉROS                          PAIE      CHANCES',
    ...([
      ['plein', 'un numéro : numeros=17', 1], ['cheval', 'deux voisins : numeros=17,18', 2],
      ['transversale', 'une rangée : numeros=4 (4-5-6)', 3], ['carre', 'quatre : numeros=1,2,4,5', 4],
      ['sixain', 'deux rangées : numeros=1 (1 à 6)', 6], ['douzaine', 'numeros=1, 2 ou 3', 12],
      ['colonne', 'numeros=1, 2 ou 3', 12], ['rouge, noir', 'pari=rouge ou pari=noir', 18],
      ['pair, impair', 'le 0 ne compte pas', 18], ['manque, passe', '1 à 18, 19 à 36', 18],
    ] as const).map(([nom, num, n]) => `${nom.padEnd(14)}${num.padEnd(34)}${`${36 / n - 1} c. 1`.padEnd(10)}${n}/37`), '',
    'Quel que soit le pari, tu récupères en moyenne 36/37 de ta mise : le zéro',
    'fait gagner la maison (2,7 % de chaque mise, en moyenne).', '',
    'EXEMPLES (P = adresse de ta partie)',
    '  "$P/jouer/roulette?mise=20&pari=plein&numeros=17"',
    '  "$P/jouer/roulette?mise=20&pari=cheval&numeros=17,18"',
    '  "$P/jouer/roulette?mise=20&pari=carre&numeros=1,2,4,5"',
    '  "$P/jouer/roulette?mise=50&pari=douzaine&numeros=2"',
    `  Démarrer : curl -sL "${base}/nouvelle"`,
  ], st);
}

/** Catalogue des souvenirs : titre puis id, pour tenir dans 80 colonnes. */
export function catalogue(liste: readonly Souvenir[], base: string, st: Style): string {
  return cadre(`LES ${liste.length} SOUVENIRS`, [
    ...liste.flatMap((s) => [rarete(st, s.rarete, s.titre), `  ${s.id}`]), '',
    `Fiche complète : curl -sL "${base}/souvenirs/<id>"`,
    `Ensuite : curl -sL "${base}/nouvelle"`,
  ], st);
}

/** Fiche complète d'un souvenir : cartel, ce qui s'est passé, le vrai du faux. */
export function souvenir(s: Souvenir, base: string, st: Style): string {
  return cadre(`${s.titre.toUpperCase()}`, [
    ...s.ascii.split('\n'), '',
    rarete(st, s.rarete, `${s.annee} · ${s.categorie} · ${s.rarete} · ${s.valeur} neurones · ${s.reel ? 'FAIT RÉEL' : 'FICTION'}`), '',
    s.description,
    ...(s.recit ? ['', "CE QUI S'EST PASSÉ", s.recit] : []),
    ...(s.anecdote ? ['', s.reel ? 'LE SAVIEZ-VOUS ?' : 'LE VRAI DU FAUX', s.anecdote] : []),
    '', `Ensuite : curl -sL "${base}/verite"`,
  ], st, { rarete: s.rarete });
}

export function caisse(r: ResultatCaisse, base: string, st: Style): string {
  const s = r.souvenir;
  const e = r.etat;
  const etincelles = s.rarete === 'legendaire' && st.ansi ? [peindre256(st, COULEUR_RARETE.legendaire, '✦ ✧ '.repeat(19).trimEnd())] : [];
  return cadre(`CAISSE ${r.caisse.toUpperCase()}`, [
    `... ${r.defilement.slice(-4).join(' ... ')} ...`, '',
    ...etincelles, ...s.ascii.split('\n'), ...etincelles,
    rarete(st, s.rarete, `>> ${s.titre} (${s.annee}) · ${s.rarete.toUpperCase()} · ${s.valeur} neurones`),
    `${s.reel ? '[FAIT RÉEL] ' : '[FICTION] '}${s.description}`,
    ...(s.anecdote ? [`${s.reel ? 'Le saviez-vous ?' : 'Le vrai du faux :'} ${s.anecdote}`] : []),
    ...(r.tirages.length > 1
      ? ['', `CONTENU DE LA CAISSE (${r.tirages.length} souvenirs)`, ...r.tirages.map((t) =>
        `  ${t.doublon ? 'doublon' : 'NOUVEAU'}  ${rarete(st, t.souvenir.rarete, t.souvenir.titre)} (${t.souvenir.rarete})${t.doublon ? ` +${t.remboursement}` : ''}`)]
      : [r.doublon ? `DOUBLON : détruit, remboursé ${r.remboursement} neurones.` : 'NOUVEAU ! Ajouté au musée.']),
    ...(r.tirages.some((t) => t.garanti) ? ['(garantie anti-doublons activée)'] : []),
    ...croupier(r.croupier, st), '',
    `Neurones : ${e.neurones}   Musée : ${barre(e.progression.obtenus, e.progression.total, 20)}`,
    suite(e, base),
  ], st, { rarete: s.rarete });
}

export const ligneMise = (r: ResultatJeu) =>
  `Mise : ${r.mise} neurones${r.souvenirs.length ? ` + ${r.souvenirs.length} souvenir(s)` : ''} = ${r.total}`;

function detailsJeu(r: ResultatJeu): string[] {
  const d = r.details as { numero?: number; tombe?: string; libelle?: string; paiement?: string; rouleaux?: string[]; segments?: number[]; index?: number; grille?: string[] };
  switch (r.jeu) {
    case 'roulette': return [`La bille tombe sur ${d.numero} ${String(d.tombe).toUpperCase()}. Ton pari : ${d.libelle} (paie ${d.paiement}).`];
    case 'machine': return [`  [ ${(d.rouleaux ?? []).map((s) => s.padEnd(7)).join(' | ')} ]`];
    case 'roue': return [`La roue s'arrête sur x${d.segments?.[d.index ?? 0]}.`];
    case 'grattage': return [0, 1, 2].map((l) => `  ${(d.grille ?? []).slice(l * 3, l * 3 + 3).map((s) => s.padEnd(4)).join(' ')}`);
  }
}

export function jeu(r: ResultatJeu, base: string, st: Style): string {
  const e = r.etat;
  return cadre(r.jeu.toUpperCase(), [
    ligneMise(r), '',
    ...detailsJeu(r), '',
    r.gagne ? peindre(st, 'vert', `GAGNÉ ! x${r.multiplicateur} : +${r.gain} neurones.`) : r.gain > 0 ? `Retour de ${r.gain} neurones (x${r.multiplicateur}).` : peindre(st, 'rouge', r.presque ? 'PERDU... à un cheveu !' : 'PERDU.'),
    ...(r.recuperes.length ? [`Souvenirs récupérés : ${r.recuperes.join(', ')}`] : []),
    ...(r.perdus.length ? [peindre(st, 'rouge', `Souvenirs PERDUS : ${r.perdus.join(', ')}`)] : []),
    ...croupier(r.croupier, st), '',
    `Neurones : ${e.neurones}   Musée : ${barre(e.progression.obtenus, e.progression.total, 20)}`,
    suite(e, base),
  ], st);
}

export function classement(liste: EntreeClassement[], base: string, st: Style): string {
  const lignes = liste.length
    ? ['RANG  NOM                 RECORD (neurones)   MUSÉE', ...liste.map((l) =>
      `${`${l.rang}.`.padEnd(5)} ${l.nom.padEnd(18)} ${String(l.neurones).padStart(17)}   ${String(l.souvenirs).padStart(2)}/40`)]
    : ['Personne encore. Le premier nom gravé ici pourrait être le tien.'];
  return cadre('HALL OF FAME', [
    'Les plus hauts soldes de neurones atteints en partie.', '', ...lignes, '',
    `Pour y figurer : curl -sL "${base}/nouvelle?nom=TonNom"`,
    'Rappel : un record atteint ne dit rien de ce qui reste à la fin.',
    `Ensuite : curl -sL "${base}/verite"`,
  ], st);
}

export function verite(v: Verite, base: string, st: Style): string {
  const pct = (x: number) => `${Math.round(x * 1000) / 10} %`.padStart(7);
  return cadre('ÉCRAN DE VÉRITÉ', [
    'Ce que le casino ne te disait pas.', '',
    'CAISSES          prix   commun   rare  épique  légend.  valeur moy.',
    ...v.caisses.map((c) => `${c.nom.padEnd(14)} ${String(c.prix).padStart(5)} ${pct(c.probas.commun)}${pct(c.probas.rare)}${pct(c.probas.epique)}${pct(c.probas.legendaire)}   ${String(c.valeurMoyenne).padStart(5)}`),
    '', "Coût moyen pour compléter le musée en n'achetant qu'un type de caisse :",
    ...v.caisses.map((c) => `  ${c.nom.padEnd(14)} ${String(c.coutMoyenCollection).padStart(7)} neurones`),
    `  (capital de départ : ${v.capitalInitial} ; valeur du musée complet : ${v.valeurCollection})`,
    '', 'RETOUR AU JOUEUR : pour 100 neurones misés, en moyenne tu récupères',
    ...Object.entries(v.retourAuJoueur).map(([j, r]) => `  ${j.padEnd(10)} ${r} neurones`),
    'Plus tu joues longtemps, plus tu es sûr de perdre : la maison gagne toujours.',
    '', 'LES TRUCAGES DE LA MISE EN SCÈNE', ...v.trucages.flatMap((t) => [`- ${t}`]),
    '', 'MUSÉE CONTRE CASINO : le musée garde la mémoire, le casino la vend.',
    `Ensuite : curl -sL "${base}/classement"`,
    '', `Besoin d'en parler ? ${v.aide}`,
  ], st);
}

export function fin(r: ResultatFin, base: string, st: Style): string {
  const b = r.bilan.resume;
  const titre = { victoire: 'VICTOIRE : MUSÉE COMPLET', defaite: 'GAME OVER : TOUT EST PERDU', abandon: 'TU AS ARRÊTÉ' }[b.fin ?? 'abandon'];
  return cadre(titre, [
    `Durée : ${Math.round(b.dureeSecondes / 60)} min   Paris : ${b.paris}   Caisses : ${b.caisses}`,
    `Souvenirs : ${b.souvenirs}/${b.totalSouvenirs}   Neurones restants : ${b.soldeFinal}`,
    `Souvenirs misés : ${b.souvenirsMises}   perdus : ${b.souvenirsPerdus}   Acharnement : ${b.acharnement}`,
    '', "BILAN DE L'ANALYSTE", r.bilan.analyse.texte,
  ], st) + verite(r.verite, base, st);
}

export function casse(t: TirCasse, catalogue: readonly Souvenir[], base: string, st: Style): string {
  const tombes = t.cassees.slice(0, 6).map((i) => catalogue[i % catalogue.length]?.titre).filter(Boolean) as string[];
  return cadre('CASSE-MÉMOIRE (1 tir)', [
    `Angle ${t.angle}°  Force ${t.force}/10`, '',
    ...t.briques.map((r) => r.map((b) => (b ? '[#####]' : '       ')).join('')),
    '', 'o'.padStart(38), '====='.padStart(40), '',
    `${t.cassees.length} brique(s) cassée(s) : des souvenirs tombent du plafond !`,
    ...tombes.map((x) => `  * ${x.slice(0, 70)}`),
    "(clin d'œil au musée : sans effet sur ta partie)",
    `Rejouer : curl -sL "${base}/casse-briques?angle=70&force=8"`,
  ], st);
}

export function erreur(message: string, st: Style): string {
  return cadre('OUPS', [peindre(st, 'rouge', message)], st);
}

/** Le chemin tapé est un texte non fiable : rien d'autre que des caractères d'URL ne doit atteindre le terminal. */
export function nettoyer(chemin: string): string {
  const propre = chemin.replace(/[^\w/.\-?=&,%:~]/g, '?');
  return propre.length > 60 ? propre.slice(0, 59) + '…' : propre;
}

export function nonTrouve(chemin: string, suggestion: string | null, base: string, st: Style): string {
  const aide = suggestion
    ? [`Tu voulais dire : curl -sL "${base}${suggestion}" ?`]
    : [`Retour à l'accueil : curl -sL "${base}/"`];
  // Roue figée, bille sortie de l'ovale : la dernière image reste la plus haute de l'animation.
  const figee = roueCentree(st, 0, { sortie: true });
  return cadre('OUPS', [...figee, '', peindre(st, 'rouge', `Adresse inconnue : ${nettoyer(chemin)}`), '', ...aide], st, { couleur: 196 });
}
