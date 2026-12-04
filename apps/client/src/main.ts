// Client 3D point and click. Toute la logique est sur le serveur : ce fichier
// branche la scène, l'API et l'interface.
import type { NomJeu, Replique, TypeCaisse } from '@musee/shared';
import { api } from './api.ts';
import { $, echapper, etat } from './etat.ts';
import { mesurer } from './mesure.ts';
import type { ActionScene, MuseeScene } from './scene/MuseeScene.ts';
import { bip, effet } from './sons.ts';
import { animerCaisse, animerJeu, annoncerMise, sceneDeFin } from './ui/animations.ts';
import * as ui from './ui/panneaux.ts';
import { retenir } from './ui/retenue.ts';
import { lancerTuto } from './ui/tuto.ts';
import { ouvrirCasseMemoire } from './ui/casseMemoire.ts';

/** Jeu dont le panneau est ouvert, et issue du dernier coup : qui quitte la table sur une défaite est retenu. */
let jeuOuvert: NomJeu | null = null;
let surUneDefaite = false;

/** Le joueur quitte la table : sur une défaite, le croupier lui saute dessus et lui demande s'il est sûr. */
function quitterTable(partir: () => void, jeu = jeuOuvert): void {
  const p = etat.partie;
  if (!surUneDefaite || !jeu || !p || p.fin || p.faillite) return partir();
  surUneDefaite = false;
  scene.sauterSurJoueur();
  retenir({ rester: () => { scene.rappelerCroupier(); jouer(jeu); }, partir: () => { scene.rappelerCroupier(); partir(); } });
}

// La 3D (Three.js, le plus lourd) se charge en arrière-plan : l'accueil s'affiche tout de suite.
let scene: MuseeScene;
const chargementScene = import('./scene/MuseeScene.ts').then(({ MuseeScene }) => {
  scene = new MuseeScene($<HTMLCanvasElement>('#scene'), surAction);
  ui.siFermeture(() => {
    const jeu = jeuOuvert;
    jeuOuvert = null;
    quitterTable(() => void scene.allerA('hall'), jeu);
  });
  ui.siSouvenirMontre((id) => scene.mettreEnAvant(id));
});
// L'échec est traité au clic sur « Entrer ».
chargementScene.catch(() => {});

function surAction(a: ActionScene): void {
  if (!etat.partie) return;
  // Une fiche de souvenir peut en remplacer une autre sans fermer ; le reste attend.
  const occupe = !$('#ouverture').hidden || document.querySelector<HTMLButtonElement>('#btn-miser')?.disabled;
  if (ui.panneauOuvert() && (a.type !== 'souvenir' || occupe)) return;
  bip(660, 0.04);
  switch (a.type) {
    case 'jeu': return jouer(a.jeu);
    case 'caisses': return void comptoir();
    case 'souvenir':
      void scene.allerA('musee');
      return ui.panneauSouvenir(a.id);
    case 'arcade': return casseMemoire();
    case 'classement': return voirClassement();
    case 'croupier': return ui.dire(etat.partie.faillite ? "Plus de neurones ? Tes souvenirs valent de l'or..." : 'Une petite partie ? La chance tourne ce soir.');
  }
}

/** Casse-mémoire, devant le mur du musée : les briques sont les souvenirs du joueur. */
function casseMemoire(): void {
  if (!etat.partie || etat.partie.fin) return;
  ui.fermerPanneau();
  void scene.allerA('musee');
  ouvrirCasseMemoire({
    detruit: (r) => {
      mesurer('souvenir-detruit', { rarete: r.souvenir.rarete });
      appliquer(r);
    },
    quitter: () => {
      if (!etat.partie || etat.partie.fin) return;
      void scene.allerA('musee');
      ui.panneauMusee(etat.partie.musee, etat.catalogue, casseMemoire);
    },
  });
}

function rafraichir(): void {
  if (!etat.partie) return;
  ui.majHud(etat.partie);
  scene.majTableaux(etat.partie.musee);
  majClassement();
}

/** Recharge le Hall of Fame (stèle du hall) ; un échec laisse l'ancien affichage. */
function majClassement(): Promise<void> {
  return api.classement().then((l) => scene.majClassement(l, etat.partie?.nom ?? null)).catch(() => {});
}

/** Hall of Fame : la caméra s'avance jusqu'à la stèle, plein écran ; un clic ou Échap ramène au hall. */
function voirClassement(): void {
  ui.fermerPanneau();
  void majClassement();
  void scene.allerA('classement');
}

function appliquer(rep: { etat: NonNullable<typeof etat.partie>; croupier: Replique }): void {
  const etaitEnFaillite = etat.partie?.faillite;
  etat.partie = rep.etat;
  ui.dire(rep.croupier.texte);
  rafraichir();
  if (rep.etat.fin) setTimeout(() => void afficherFin(), 1800);
  else if (rep.etat.faillite && !etaitEnFaillite) setTimeout(alerteFaillite, 1800);
}

/** La réplique IA arrive pendant ou après l'animation et remplace la réplique écrite. */
function repliqueIa(id: string, croupier: Replique): () => void {
  const attente = croupier.iaPossible ? api.croupier(id).catch(() => null) : null;
  return () => void attente?.then((x) => { if (x?.croupier?.source === 'ia') ui.dire(x.croupier.texte); });
}

function erreur(zone: HTMLElement, e: unknown): void {
  zone.innerHTML = `<span class="erreur">${echapper(e instanceof Error ? e.message : e)}</span>`;
}

async function comptoir(): Promise<void> {
  if (!etat.partie) return;
  void scene.allerA('caisses');
  ui.panneauCaisses(await api.caisses(etat.partie.id), (type) => void ouvrir(type));
}

async function ouvrir(type: TypeCaisse): Promise<void> {
  if (!etat.partie) return;
  const zone = $('#res-caisse');
  try {
    const r = await api.ouvrir(etat.partie.id, type);
    mesurer('caisse-ouverte', { type, nouveaux: r.tirages.filter((t) => !t.doublon).length });
    const afficherRepliqueIa = repliqueIa(r.etat.id, r.croupier);
    await animerCaisse(scene, r, zone);
    appliquer(r);
    ui.majCaisses();
    afficherRepliqueIa();
  } catch (e) {
    erreur(zone, e);
  }
}

function jouer(jeu: NomJeu): void {
  jeuOuvert = jeu;
  void scene.allerA(jeu);
  ui.panneauJeu(jeu, (pari) => void miser(jeu, pari));
}

async function miser(jeu: NomJeu, pari: ui.Pari): Promise<void> {
  if (!etat.partie) return;
  const zone = $('#res-jeu');
  const bouton = $<HTMLButtonElement>('#btn-miser');
  bouton.disabled = true;
  try {
    annoncerMise(scene, jeu, Number($('#panneau').dataset.niveau ?? 0));
    const r = await api.jouer(etat.partie.id, jeu, pari);
    mesurer('pari', {
      jeu,
      resultat: r.gagne ? 'gagne' : r.presque ? 'presque' : 'perdu',
      souvenirs_mises: r.souvenirs.length,
      souvenirs_perdus: r.perdus.length,
    });
    const afficherRepliqueIa = repliqueIa(r.etat.id, r.croupier);
    await animerJeu(scene, r, zone);
    surUneDefaite = !r.gagne;
    appliquer(r);
    ui.majMise(r.etat);
    afficherRepliqueIa();
  } catch (e) {
    erreur(zone, e);
  }
  bouton.disabled = false;
}

function alerteFaillite(): void {
  if (!etat.partie) return;
  mesurer('faillite', { souvenirs: etat.partie.musee.length });
  if (ui.panneauLateralOuvert()) ui.fermerPanneau();
  effet('secousse');
  ui.panneauFaillite(etat.partie, { jouer, partir: () => void arreter() });
}

async function afficherFin(): Promise<void> {
  const p = etat.partie;
  if (!p?.fin) return;
  await sceneDeFin(scene, p.fin);
  const r = await api.fin(p.id);
  const b = r.bilan.resume;
  mesurer('fin-de-partie', { issue: p.fin, souvenirs: b.souvenirs, paris: b.paris, caisses: b.caisses, minutes: Math.round(b.dureeSecondes / 60) });
  ui.panneauFin(r);
}

async function arreter(): Promise<void> {
  if (!etat.partie || etat.partie.fin) return;
  etat.partie = (await api.arreter(etat.partie.id)).etat;
  rafraichir();
  await afficherFin();
}

/** Pastille discrète : l'id de la partie, et au clic la commande curl pour la jouer au terminal. */
function montrerCurl(id: string): void {
  const b = $<HTMLButtonElement>('#btn-curl');
  const commande = `curl -sL "${location.origin}/p/${id}"`;
  b.textContent = `>_ ${id}`;
  b.hidden = false;
  b.onclick = () => {
    void navigator.clipboard?.writeText(commande).catch(() => {});
    b.textContent = 'copié';
    setTimeout(() => { b.textContent = `>_ ${id}`; }, 1500);
  };
}

async function entrer(): Promise<void> {
  await chargementScene;
  if (!etat.catalogue.length) {
    etat.catalogue = await api.souvenirs();
    scene.creerTableaux(etat.catalogue);
  }
  const id = sessionStorage.getItem('partie');
  etat.partie = id ? await api.etat(id).catch(() => null) : null;
  // Un nouveau nom saisi ouvre une nouvelle partie : le record ne passe pas d'un nom à l'autre.
  const nom = nomSaisi();
  if (!etat.partie || etat.partie.fin || (nom && etat.partie.nom !== nom)) {
    const { croupier, ...partie } = await api.nouvelle(nom || undefined);
    etat.partie = partie;
    ui.dire(croupier.texte);
    mesurer('partie-commencee', {});
  }
  sessionStorage.setItem('partie', etat.partie.id);
  // L'adresse devient celle de curl : `/p/<id>` marche dans le navigateur et au terminal.
  history.replaceState(null, '', `/p/${etat.partie.id}`);
  montrerCurl(etat.partie.id);
  rafraichir();
  $('#accueil').hidden = true;
  // Mini tuto une fois par session (bouton « ? » pour le revoir).
  if (!sessionStorage.getItem('tuto-vu')) tuto();
}

function tuto(): void {
  ui.fermerPanneau();
  jeuOuvert = null;
  lancerTuto((lieu) => void scene.allerA(lieu), () => sessionStorage.setItem('tuto-vu', '1'));
}

// Raccourcis accessibles au clavier (mêmes actions que le clic dans la scène).
document.querySelectorAll<HTMLButtonElement>('[data-aller]').forEach((b) => b.addEventListener('click', () => {
  if (!etat.partie) return;
  const partie = etat.partie;
  const lieu = b.dataset.aller;
  const aller = (): void => {
    if (lieu === 'hall') { ui.fermerPanneau(); if (scene.lieu === 'classement') void scene.allerA('hall'); }
    else if (lieu === 'caisses') { jeuOuvert = null; void comptoir(); }
    else if (lieu === 'musee') {
      jeuOuvert = null;
      void scene.allerA('musee');
      ui.panneauMusee(partie.musee, etat.catalogue, casseMemoire);
    }
    else if (lieu === 'arcade') casseMemoire();
    else if (lieu === 'classement') { jeuOuvert = null; voirClassement(); }
    else jouer(lieu as NomJeu);
  };
  // Quitter une table pour un autre lieu, comme avec « Fermer » : sur une défaite,
  // le croupier saute sur le joueur. (« Hall » passe déjà par fermerPanneau.)
  const jeu = jeuOuvert;
  if (lieu !== 'hall' && jeu && lieu !== jeu && ui.panneauOuvert()) {
    jeuOuvert = null;
    quitterTable(aller, jeu);
  } else aller();
}));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  ui.fermerPanneau();
  if (scene?.lieu === 'classement') void scene.allerA('hall');
});

$('#url-curl').textContent = location.origin;
function reglerCalme(calme: boolean): void {
  etat.calme = calme;
  document.body.classList.toggle('calme', calme);
  for (const b of document.querySelectorAll('#btn-calme, #btn-calme-accueil')) b.setAttribute('aria-pressed', String(calme));
}
reglerCalme(etat.calme);
for (const id of ['#btn-calme', '#btn-calme-accueil']) $(id).addEventListener('click', () => reglerCalme(!etat.calme));
$('#btn-arreter').addEventListener('click', () => quitterTable(() => void arreter()));
$('#btn-tuto').addEventListener('click', tuto);
/** Même règle que le serveur (NomJoueur) : 16 caractères, lettres, chiffres, espaces et . _ ' - */
const NOM_VALIDE = /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{0,15}$/u;
const champNom = $<HTMLInputElement>('#nom-joueur');
function nomSaisi(): string {
  return champNom.value.trim();
}
champNom.addEventListener('input', () => champNom.setCustomValidity(''));
$<HTMLFormElement>('#form-nom').addEventListener('submit', (e) => {
  e.preventDefault();
  $<HTMLButtonElement>('#btn-jouer').click();
});
$<HTMLButtonElement>('#btn-jouer').addEventListener('click', async (e) => {
  const bouton = e.currentTarget as HTMLButtonElement;
  if (nomSaisi() && !NOM_VALIDE.test(nomSaisi())) {
    champNom.setCustomValidity("16 caractères au plus : lettres, chiffres, espaces et . _ ' -");
    champNom.reportValidity();
    return;
  }
  bouton.disabled = true;
  bouton.textContent = 'Chargement…';
  try {
    await entrer();
  } catch {
    bouton.disabled = false;
    bouton.textContent = 'Échec du chargement : recharge la page';
    bouton.onclick = () => location.reload();
  }
});
// Retour de l'arcade, ou lien du terminal (`/p/<id>` ou `/?partie=<id>`) :
// on rentre directement dans le hall, avec la partie en cours.
const recu = new URLSearchParams(location.search);
const lien = recu.get('partie') ?? /^\/p\/([\w-]{1,64})\/?$/.exec(location.pathname)?.[1] ?? null;
if (lien && /^[\w-]{1,64}$/.test(lien)) sessionStorage.setItem('partie', lien);
if (recu.has('retour') || lien) {
  if (sessionStorage.getItem('partie')) $<HTMLButtonElement>('#btn-jouer').click();
  else history.replaceState(null, '', '/');
}
