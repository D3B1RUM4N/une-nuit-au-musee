# Défi « Conforme by design » : brouillon du PDF (4 pages max)

BROUILLON à relire et compléter par un humain. Chaque affirmation doit rester vraie
pour le site déployé : toute contradiction coûte 2 points, un document générique 4.
Les [À COMPLÉTER] sont des informations que seul l'équipe connaît.

## 1. Le site

- URL : https://ndi26.cnampagnon.fr/
- Accès aux statistiques : [À COMPLÉTER : lien de partage public Umami ou identifiants de lecture]
- Page conseillée pour le test en direct : https://ndi26.cnampagnon.fr/ (accueil du jeu).
  La visite apparaît dans Umami en quelques secondes.

## 2. Registre des traitements

| Traitement | Finalité | Données | Base légale | Durée | Destinataires / sous-traitants | Transfert hors UE |
| --- | --- | --- | --- | --- | --- | --- |
| Partie de jeu | Faire fonctionner le jeu, bilan de fin | Identifiant aléatoire, solde, souvenirs, actions de jeu | Intérêt légitime (service demandé) | Mémoire vive et, si activée, base PostgreSQL de l'équipe ; détail effacé en fin de partie ; partie supprimée environ 2 h après sa création (purge toutes les 10 min) | Équipe | Non |
| Hall of Fame | Classement public des meilleurs scores | Pseudonyme facultatif (16 car.), record de neurones, souvenirs, date | Consentement (saisie volontaire) | 30 jours après le score (purge toutes les 10 min) ; mémoire et, si activée, base PostgreSQL | Public | Non |
| Identifiant de partie dans le navigateur | Retrouver sa partie au rechargement | Identifiant aléatoire et indicateur « tuto vu » (`sessionStorage`) | Strictement nécessaire (art. 82 loi Informatique et Libertés) | Fermeture de l'onglet | Aucun | Non |
| Croupier et analyste IA | Générer les textes du jeu | Événements et statistiques chiffrées, sans donnée personnelle | Intérêt légitime | [À COMPLÉTER : conditions de conservation de l'API] | Anthropic (API Claude) | [À COMPLÉTER : oui (États-Unis) ? garanties] |
| Mesure d'audience | Statistiques de fréquentation et d'usage du jeu | Pages vues, référent, navigateur, appareil, pays, événements de jeu (voir ci-dessous) ; sans cookie | Intérêt légitime ; exemptée de consentement | [À COMPLÉTER : rétention Umami] | Instance Umami de l'équipe, hébergée par [À COMPLÉTER] | [À COMPLÉTER] |
| Journaux serveur | Sécurité, diagnostic | [À COMPLÉTER : IP, date, URL ?] | Intérêt légitime | [À COMPLÉTER] | Équipe, hébergeur | [À COMPLÉTER] |

Le serveur MCP (`/mcp`) et la version terminal (`curl`) utilisent les mêmes
traitements « Partie de jeu » : aucune donnée supplémentaire.

## 3. Choix de mesure d'audience : exemptée de consentement

- Outil : Umami, sans cookie ni identifiant persistant, script servi par notre
  instance (pas de service tiers publicitaire).
- Pourquoi l'exemption : finalité strictement statistique, données non recoupées
  avec d'autres traitements, pas de suivi entre sites, conformément aux
  conditions d'exemption de la CNIL pour la mesure d'audience. [À COMPLÉTER :
  vérifier et citer la page CNIL sur les solutions de mesure d'audience exemptées
  et la configuration réelle de l'instance : anonymisation IP, durée.]
- Preuve : aucun cookie déposé (onglet Stockage du navigateur vide hors
  `sessionStorage`), attribut `data-do-not-track` actif. [À COMPLÉTER : capture.]

Événements envoyés par le client 3D uniquement (pas par `curl` ni MCP), définis
dans `apps/client/src/mesure.ts` :

| Événement | Propriétés |
| --- | --- |
| `partie-commencee` | aucune |
| `caisse-ouverte` | type de caisse, nombre de nouveaux souvenirs |
| `pari` | jeu, résultat, nombre de souvenirs misés et perdus |
| `faillite` | nombre de souvenirs au musée |
| `souvenir-detruit` | rareté du souvenir cassé au casse-mémoire |
| `fin-de-partie` | issue, souvenirs, paris, caisses, durée en minutes |

Aucun identifiant de partie, aucun texte saisi. Umami rattache ces événements à la
visite comme les pages vues. Avec « Ne pas me pister », rien n'est envoyé.
[À COMPLÉTER : relire les conditions d'exemption de la CNIL en tenant compte de
ces événements.]

## 4. Choix de partage : sans traceur

- Liens simples vers LinkedIn, Bluesky et Mastodon (`<a href>`), aucun script
  ni bouton embarqué du réseau social : rien n'est chargé avant le clic.
- Preuve : onglet Réseau du navigateur sur la page d'accueil, aucune requête vers
  un domaine de réseau social. [À COMPLÉTER : capture.]

## 5. Protection des données dès la conception

- Pas de compte, pas de formulaire, pas de cookie.
- Toutes les ressources (Three.js, images, polices système) sont servies par
  notre serveur : aucune ressource tierce (pas de CDN, pas de Google Fonts).
- La télémétrie du jeu est anonyme, en mémoire, et effacée dès le bilan calculé.
- Les envois à l'API Claude ne contiennent que des chiffres et des événements de jeu.
- Les secrets (clé API, base de données) restent côté serveur, hors du dépôt Git.
