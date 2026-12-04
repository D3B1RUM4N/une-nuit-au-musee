// Interface 2D : HUD, bulle du croupier et panneaux. Ne calcule rien :
// elle affiche ce que le serveur renvoie.
import type { EntreeClassement, EtatPartie, InfoCaisse, NomJeu, ResultatFin, Souvenir, TypeCaisse, TypePari } from '@musee/shared';
import { $, RARETE_NOM, echapper, etat } from '../etat.ts';
import { coffre } from './coffres.ts';
import { brancherTapis, htmlTapis, multiplicateurRoulette, pariRoulette } from './tapis.ts';
import { lancerEclats, monterObjets } from './revelation.ts';
import { bip } from '../sons.ts';

const NOMS_JEUX: Record<NomJeu, string> = { roulette: 'Roulette', machine: 'Machine à sous', roue: 'Roue de la fortune', grattage: 'Ticket à gratter' };
const JEUX = Object.keys(NOMS_JEUX) as NomJeu[];

const boutonFermer = '<div class="actions"><button data-fermer>Fermer</button></div>';

function surClic(selecteur: string, action: (bouton: HTMLButtonElement) => void): void {
  document.querySelectorAll<HTMLButtonElement>(selecteur).forEach((b) => b.addEventListener('click', () => action(b)));
}

export function majHud(p: EtatPartie): void {
  $('#neurones').textContent = String(p.neurones);
  $('#progression').textContent = `${p.progression.obtenus} / ${p.progression.total}`;
}

let minuterieBulle: ReturnType<typeof setTimeout> | undefined;
export function dire(texte: string): void {
  const b = $('#bulle');
  b.textContent = texte;
  b.hidden = false;
  clearTimeout(minuterieBulle);
  minuterieBulle = setTimeout(() => { b.hidden = true; }, 6000);
}

export function ouvrirPanneau(html: string, lateral = false): void {
  const p = $('#panneau');
  p.innerHTML = html;
  p.hidden = false;
  p.classList.toggle('lateral', lateral);
  p.classList.remove('etroit');
  delete p.dataset.niveau;
  p.querySelector('[data-fermer]')?.addEventListener('click', fermerPanneau);
  p.querySelector<HTMLElement>('button, input')?.focus();
}

let auFermer = (): void => {};
/** Appelé à chaque fermeture de panneau (la scène y ramène la caméra au hall). */
export function siFermeture(action: () => void): void {
  auFermer = action;
}

export function fermerPanneau(): void {
  if ($('#panneau').hidden) return;
  $('#panneau').hidden = true;
  auFermer();
}

export const panneauOuvert = () => !$('#panneau').hidden;
export const panneauLateralOuvert = () => panneauOuvert() && $('#panneau').classList.contains('lateral');

export function panneauSouvenir(id: string): void {
  const s = etat.catalogue.find((x) => x.id === id);
  if (!s || !etat.partie?.musee.includes(id)) {
    ouvrirPanneau(`<h2>Emplacement vide</h2><p>Ce souvenir n'a pas encore été retrouvé. Ouvre des caisses au comptoir.</p>${boutonFermer}`, true);
    return;
  }
  // Feuilleter sa collection : souvenirs possédés, dans l'ordre du mur.
  const possedes = etat.catalogue.filter((x) => etat.partie?.musee.includes(x.id));
  const i = possedes.findIndex((x) => x.id === id);
  const voisin = (d: number) => possedes[(i + d + possedes.length) % possedes.length]!.id;
  // Même langage que l'ouverture des caisses : rayons, onde, bandeau, reflet holographique.
  const rang = ['commun', 'rare', 'epique', 'legendaire'].indexOf(s.rarete);
  ouvrirPanneau(`<div class="fiche-carte fiche-${s.rarete} drop-${s.rarete} ouverte" style="--teinte: var(--${s.rarete})">
      ${rang >= 1 ? '<div class="drop-rayons fiche-rayons" aria-hidden="true"></div><div class="drop-onde fiche-onde" aria-hidden="true"></div>' : ''}
      ${rang >= 2 ? `<div class="objet-3d fiche-objet" data-objet="${s.id}">${s.image ? `<img src="/${echapper(s.image)}" alt="">` : ''}</div>`
        : s.image ? `<div class="fiche-image${rang >= 1 ? ' holo' : ''}"><img src="/${echapper(s.image)}" alt=""></div>` : ''}
      ${rang >= 1 ? `<div class="drop-bandeau">${RARETE_NOM[s.rarete]}</div>` : ''}
      <h2>${echapper(s.titre)}</h2><p class="r-${s.rarete}">${RARETE_NOM[s.rarete]} · ${s.valeur} neurones · ${s.annee}</p>
    </div>
    <p><span class="badge-${s.reel ? 'reel' : 'fiction'}">${s.reel ? 'Fait réel' : 'Fiction'}</span> ${echapper(s.description)}</p>
    ${s.recit ? `<section class="recit"><h3>Ce qui s'est passé</h3><p>${echapper(s.recit)}</p></section>` : ''}
    ${s.anecdote ? `<aside class="anecdote"><b>${s.reel ? 'Le saviez-vous ?' : 'Le vrai du faux'}</b>${echapper(s.anecdote)}</aside>` : ''}
    <div class="actions feuilleter">${possedes.length > 1 ? `<button data-voisin="${voisin(-1)}" aria-label="Souvenir précédent">‹ Précédent</button><span>${i + 1} / ${possedes.length}</span><button data-voisin="${voisin(1)}" aria-label="Souvenir suivant">Suivant ›</button>` : ''}</div>
    ${boutonFermer}`, true);
  surClic('[data-voisin]', (b) => panneauSouvenir(b.dataset.voisin!));
  $('#panneau').scrollTop = 0;
  const image = document.querySelector<HTMLImageElement>('#panneau img');
  image?.addEventListener('error', () => image.remove());
  const fiche = document.querySelector<HTMLElement>('#panneau .fiche-carte');
  if (fiche) monterObjets(fiche);
  if (fiche && rang >= 1) {
    setTimeout(() => lancerEclats(fiche, s.rarete, [0, 14, 26, 44][rang]), 250);
    setTimeout(() => { bip(90, 0.3, 'sine', 0.06); bip(660 + rang * 120, 0.12, 'triangle', 0.03); }, 200);
  }
  auSouvenir(id);
}

let auSouvenir = (_id: string): void => {};
/** Appelé quand la fiche d'un souvenir obtenu s'ouvre (la scène fait bondir son tableau). */
export function siSouvenirMontre(action: (id: string) => void): void {
  auSouvenir = action;
}

export function panneauCaisses(caisses: InfoCaisse[], ouvrir: (type: TypeCaisse) => void): void {
  const solde = etat.partie?.neurones ?? 0;
  const barre = (c: InfoCaisse) => (['commun', 'rare', 'epique', 'legendaire'] as const)
    .map((r) => `<span class="part-${r}" style="flex:${c.probas[r]}" title="${RARETE_NOM[r]} : ${Math.round(c.probas[r] * 100)} %"></span>`).join('');
  ouvrirPanneau(`<h2>Comptoir des caisses</h2>
    <div class="coffres">${caisses.map((c) => `<button class="coffret coffret-${c.type}" data-caisse="${c.type}" data-prix="${c.prix}" ${solde < c.prix ? 'disabled' : ''}>
      ${coffre(c.type)}
      <span class="infos"><b>${echapper(c.nom)}</b>
        <span class="quantite">${c.quantite} souvenir${c.quantite > 1 ? 's' : ''}</span>
        <span class="repartition">${barre(c)}</span>
        <small>Épique ${Math.round(c.probas.epique * 100)} % · Légendaire ${Math.round(c.probas.legendaire * 100)} %</small></span>
      <span class="prix">${c.prix}<small>neurones</small></span></button>`).join('')}</div>
    <p id="res-caisse" class="resultat" aria-live="polite"></p>
    ${boutonFermer}`, true);
  surClic('[data-caisse]', (b) => ouvrir(b.dataset.caisse as TypeCaisse));
}

/** Après une ouverture, les coffrets trop chers pour le solde se grisent. */
export function majCaisses(): void {
  const solde = etat.partie?.neurones ?? 0;
  document.querySelectorAll<HTMLButtonElement>('[data-caisse]').forEach((b) => { b.disabled = solde < Number(b.dataset.prix); });
}

export interface Pari {
  mise: number;
  souvenirs: string[];
  /** Roulette : pari du casino et numéros joués. */
  pari?: TypePari | undefined;
  numeros?: number[] | undefined;
}

function lirePari(): Pari {
  return {
    mise: Number($<HTMLInputElement>('#mise').value || 0),
    souvenirs: [...document.querySelectorAll<HTMLInputElement>('.souvenirs input:checked')].map((i) => i.value),
    ...(document.querySelector('.tapis-roulette') ? pariRoulette() ?? {} : {}),
  };
}

export function panneauJeu(jeu: NomJeu, miser: (pari: Pari) => void): void {
  const p = etat.partie;
  if (!p) return;
  const possedes = etat.catalogue.filter((s) => p.musee.includes(s.id));
  ouvrirPanneau(`<h2>${NOMS_JEUX[jeu]}</h2>
    <div class="mise">
      <div class="mise-tete"><label for="mise">Ta mise</label><input id="mise" type="number" min="0" max="${Math.min(p.neurones, p.miseMax)}" value="${p.faillite ? 0 : Math.min(p.neurones, 50)}"><span>neurones</span></div>
      <input id="mise-curseur" type="range" min="0" max="${Math.min(p.neurones, p.miseMax)}" step="5" value="${p.faillite ? 0 : Math.min(p.neurones, 50)}" aria-label="Mise">
      <div class="jetons">${[10, 50, 100, 250, 500].map((v) => `<button type="button" class="jeton" data-jeton="${v}">+${v}</button>`).join('')}<button type="button" class="jeton tapis" data-jeton="max">Tapis</button><button type="button" class="jeton raz" data-jeton="0">0</button></div>
      <div class="potentiel"><div class="jauge"><span></span></div>
        <p><span id="mise-niveau">Prudent</span> · gain possible jusqu'à <b id="mise-gain">0</b> neurones</p>
        <small>min ${p.miseMin}, max ${p.miseMax} · plus tu mises, plus le gain peut être gros</small></div>
    </div>
    ${jeu === 'roulette' ? `<label>Ton pari</label>${htmlTapis()}` : ''}
    ${possedes.length ? `<label>Ajouter des souvenirs à la mise</label><div class="souvenirs">${possedes.map((s) =>
      `<label><input type="checkbox" value="${s.id}"> <span class="r-${s.rarete}">${echapper(s.titre)}</span><span class="valeur">${s.valeur}</span></label>`).join('')}</div>` : ''}
    <p id="res-jeu" class="resultat" aria-live="polite"></p>
    <div class="actions"><button class="principal" id="btn-miser">Jouer</button><button data-fermer>Fermer</button></div>`, true);
  $('#btn-miser').addEventListener('click', () => {
    // Un cheval à moitié choisi n'est pas un pari : on le signale au lieu de jouer.
    if (jeu === 'roulette' && !pariRoulette()) return void $('#pari-resume').classList.add('alerte');
    miser(lirePari());
  });
  brancherMise(jeu);
  if (jeu === 'roulette') brancherTapis(() => {
    $('#pari-resume').classList.remove('alerte');
    $('#mise').dispatchEvent(new Event('input'));
  });
}

/** Multiplicateur maximal de chaque jeu (identique aux réglages du serveur). */
const GAIN_MAX: Record<NomJeu, number> = { roulette: 2, roue: 5, machine: 100, grattage: 20 };
const NIVEAUX = ['Prudent', 'Audacieux', 'Gros joueur', 'Flambeur', 'TAPIS'];

/** Niveau de 0 à 4 d'une mise totale, d'après la mise maximale. */
export function niveauMise(total: number, max: number): number {
  const r = total / Math.max(1, max);
  return r >= 0.95 ? 4 : r >= 0.5 ? 3 : r >= 0.25 ? 2 : r >= 0.1 ? 1 : 0;
}

function brancherMise(jeu: NomJeu): void {
  const champ = $<HTMLInputElement>('#mise');
  const curseur = $<HTMLInputElement>('#mise-curseur');
  const panneau = $('#panneau');
  const majAffichage = () => {
    const p = etat.partie;
    if (!p) return;
    const souvenirs = [...document.querySelectorAll<HTMLInputElement>('.souvenirs input:checked')]
      .reduce((t, i) => t + (etat.catalogue.find((s) => s.id === i.value)?.valeur ?? 0), 0);
    const total = Number(champ.value || 0) + souvenirs;
    const niveau = niveauMise(total, p.miseMax);
    $('#mise-gain').textContent = Math.round(total * (jeu === 'roulette' ? multiplicateurRoulette() : GAIN_MAX[jeu])).toLocaleString('fr-FR');
    $('#mise-niveau').textContent = NIVEAUX[niveau]! + (souvenirs ? ` (+${souvenirs} en souvenirs)` : '');
    $<HTMLElement>('.jauge span').style.width = `${Math.min(100, (total / p.miseMax) * 100)}%`;
    panneau.dataset.niveau = String(niveau);
  };
  const regler = (v: number) => {
    const max = Number(champ.max);
    champ.value = curseur.value = String(Math.max(0, Math.min(max, Math.round(v))));
    majAffichage();
  };
  champ.addEventListener('input', () => { curseur.value = champ.value; majAffichage(); });
  curseur.addEventListener('input', () => { champ.value = curseur.value; majAffichage(); });
  surClic('[data-jeton]', (b) => {
    const v = b.dataset.jeton!;
    regler(v === 'max' ? Number(champ.max) : v === '0' ? 0 : Number(champ.value || 0) + Number(v));
  });
  document.querySelectorAll('.souvenirs input').forEach((i) => i.addEventListener('change', majAffichage));
  majAffichage();
}

/** Après un pari, le champ de mise suit le nouveau solde. */
export function majMise(p: EtatPartie): void {
  const champ = document.querySelector<HTMLInputElement>('#mise');
  if (!champ) return;
  const max = Math.min(p.neurones, p.miseMax);
  champ.max = String(max);
  if (Number(champ.value) > max) champ.value = String(max);
  const curseur = document.querySelector<HTMLInputElement>('#mise-curseur');
  if (curseur) {
    curseur.max = String(max);
    curseur.value = champ.value;
  }
  champ.dispatchEvent(new Event('input'));
  // Les souvenirs perdus ou rendus ne doivent plus être proposés à tort.
  document.querySelectorAll<HTMLInputElement>('.souvenirs input').forEach((i) => {
    if (!p.musee.includes(i.value)) i.closest('label')?.remove();
  });
}

/** Faillite : le croupier pousse à miser un souvenir. */
export function panneauFaillite(p: EtatPartie, actions: { jouer: (jeu: NomJeu) => void; partir: () => void }): void {
  ouvrirPanneau(`<h2>Plus assez de neurones</h2>
    <p>Il te reste ${p.neurones} neurones, moins que la mise minimale (${p.miseMin}).</p>
    <p>Le croupier : <b>« Tes souvenirs valent de l'or. Un seul pari et tu repars. »</b></p>
    <p>Mise un souvenir sur un jeu : si tu gagnes, tu le gardes et tu empoches sa valeur. Si tu perds, il disparaît du musée.</p>
    <div class="actions">${JEUX.map((j) => `<button class="principal" data-jeu="${j}">${j}</button>`).join('')}</div>
    <div class="actions"><button id="btn-partir">Arrêter et partir</button><button data-fermer>Regarder le musée</button></div>`);
  surClic('[data-jeu]', (b) => actions.jouer(b.dataset.jeu as NomJeu));
  $('#btn-partir').addEventListener('click', actions.partir);
}

export function panneauMusee(musee: readonly string[], catalogue: readonly Souvenir[], casser?: () => void): void {
  const possedes = catalogue.filter((s) => musee.includes(s.id));
  const valeur = possedes.reduce((t, s) => t + s.valeur, 0);
  ouvrirPanneau(`<h2>Mon musée</h2>
    <p class="progression-musee"><b>${possedes.length}</b> / ${catalogue.length} souvenirs · valeur ${valeur} neurones</p>
    <div class="jauge"><span style="width:${(possedes.length / catalogue.length) * 100}%"></span></div>
    <p class="petit">Clique un tableau sur le mur pour le voir de près.</p>
    ${casser ? `<div class="casse-appel"><button type="button" id="btn-casse" ${possedes.length ? '' : 'disabled'}>🧱 Casse-mémoire</button>
      <small>${possedes.length ? `Tes souvenirs deviennent des briques. Chaque carte cassée est <b>détruite pour toujours</b> et rachetée à moitié prix (jusqu'à ${Math.floor(valeur / 2)} neurones).` : 'Il te faut des souvenirs à casser.'}</small></div>` : ''}
    ${possedes.length ? `<ul class="liste-musee">${possedes.map((s) => `<li><button data-souvenir="${s.id}" class="discret item-${s.rarete}"><span class="r-${s.rarete}">●</span> ${echapper(s.titre)}</button></li>`).join('')}</ul>` : "<p>Aucun souvenir pour l'instant : le mur attend.</p>"}
    ${boutonFermer}`, true);
  $('#panneau').classList.add('etroit');
  surClic('[data-souvenir]', (b) => panneauSouvenir(b.dataset.souvenir!));
  if (casser) document.querySelector('#btn-casse')?.addEventListener('click', casser);
}

/** Hall of Fame : dix meilleurs records, la ligne du joueur en évidence. */
export function panneauClassement(liste: readonly EntreeClassement[], moi: { nom: string | null; record: number } | null): void {
  const MEDAILLES = ['🥇', '🥈', '🥉'];
  const lignes = liste.map((l) => `<li class="${moi?.nom === l.nom ? 'moi' : ''}">
      <span class="rang">${MEDAILLES[l.rang - 1] ?? l.rang}</span><span class="nom">${echapper(l.nom)}</span>
      <b>${l.neurones.toLocaleString('fr-FR')}</b><small>${l.souvenirs}/40</small></li>`).join('');
  const toi = !moi ? '' : moi.nom
    ? `<p class="petit">Ton record : <b>${moi.record.toLocaleString('fr-FR')}</b> neurones, sous le nom <b>${echapper(moi.nom)}</b>.</p>`
    : '<p class="petit">Partie anonyme : elle ne compte pas. Donne ton nom sur l’accueil à la prochaine partie.</p>';
  ouvrirPanneau(`<h2>Hall of Fame</h2>
    <p class="petit">Les plus hauts soldes de neurones atteints en partie.</p>
    ${liste.length ? `<ol class="classement">${lignes}</ol>` : '<p>Personne encore. Le premier nom gravé ici pourrait être le tien.</p>'}
    ${toi}
    <p class="petit avert-classement">Un record atteint ne dit rien de ce qui reste à la fin : au casino, le solde redescend presque toujours.</p>
    ${boutonFermer}`, true);
  $('#panneau').classList.add('etroit');
}

// Partage : simples liens, aucun script tiers chargé (RGPD).
export function liensPartage(message: string) {
  const url = encodeURIComponent(location.origin);
  const texte = encodeURIComponent(`${message} ${location.origin}`);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    bluesky: `https://bsky.app/intent/compose?text=${texte}`,
    mastodon: `https://mastodonshare.com/?text=${texte}`,
  };
}

function htmlPartage(message: string): string {
  const l = liensPartage(message);
  return `<p class="petit">Partager : <a href="${l.linkedin}" target="_blank" rel="noopener noreferrer">LinkedIn</a> ·
    <a href="${l.bluesky}" target="_blank" rel="noopener noreferrer">Bluesky</a> ·
    <a href="${l.mastodon}" target="_blank" rel="noopener noreferrer">Mastodon</a></p>`;
}

/** Bilan de l'analyste et écran de vérité. */
export function panneauFin({ bilan, verite: v }: ResultatFin): void {
  const b = bilan.resume;
  const titre = { victoire: 'Musée complet !', defaite: 'Tout est perdu', abandon: 'Tu as arrêté' }[b.fin ?? 'abandon'];
  ouvrirPanneau(`<h2>${titre}</h2>
    <p>${b.souvenirs}/${b.totalSouvenirs} souvenirs, ${b.soldeFinal} neurones, ${b.paris} paris, ${b.caisses} caisses.</p>
    <h3>Bilan de l'analyste</h3><p>${echapper(bilan.analyse.texte)}</p>
    <h3>Écran de vérité</h3>
    <table><tr><th>Caisse</th><th>Prix</th><th>Légendaire</th><th>Coût moyen du musée</th></tr>
      ${v.caisses.map((c) => `<tr><td>${echapper(c.nom)}</td><td>${c.prix}</td><td>${Math.round(c.probas.legendaire * 100)} %</td><td>${c.coutMoyenCollection}</td></tr>`).join('')}</table>
    <p>Pour 100 neurones misés, tu récupères en moyenne : ${Object.entries(v.retourAuJoueur).map(([j, x]) => `${j} ${x}`).join(', ')}.
      La maison gagne toujours.</p>
    <h3>Les trucages de la mise en scène</h3><ul>${v.trucages.map((t) => `<li>${echapper(t)}</li>`).join('')}</ul>
    <p class="petit">${echapper(v.aide)}</p>
    ${htmlPartage(`J'ai fini « Une nuit au musée » avec ${b.souvenirs}/${b.totalSouvenirs} souvenirs.`)}
    <div class="actions"><button class="principal" id="btn-rejouer">Rejouer</button></div>`);
  $('#btn-rejouer').addEventListener('click', () => location.reload());
}
