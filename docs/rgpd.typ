// Défi « Conforme by design » : PDF de 4 pages maximum.
// Compiler : typst compile docs/rgpd.typ docs/rgpd.pdf
// Chaque affirmation doit rester vraie pour le site déployé.

#set document(title: "Conforme by design : Une nuit au musée")
#let accent = rgb("#1a4f8b")
#set page(
  paper: "a4",
  margin: (x: 1.7cm, top: 1.6cm, bottom: 1.7cm),
  numbering: "1 / 1",
  footer: context [
    #set text(size: 7.5pt, fill: luma(110))
    CNAM1-ING34 · Nuit de l'Info 2026 · défi « Conforme by design »
    #h(1fr) #counter(page).display("1 / 1", both: true)
  ],
)
#set text(lang: "fr", size: 10pt)
#set par(justify: true, leading: 0.6em)
#set heading(numbering: "1.")
#show heading: set text(fill: accent)
#show heading.where(level: 1): it => block(above: 1.3em, below: 0.7em, width: 100%,
  stroke: (bottom: 0.6pt + accent), inset: (bottom: 3pt), text(size: 12pt, it))
#show link: set text(fill: accent)
#show raw: set text(size: 0.9em)

// À COMPLÉTER : information que seule l'équipe connaît.
#let todo(t) = highlight(fill: yellow)[\[À COMPLÉTER : #t\]]

#let tableau(n, ..cellules) = table(
  columns: n,
  inset: 4.5pt,
  align: left + top,
  stroke: 0.4pt + luma(150),
  fill: (_, y) => if y == 0 { rgb("#dce8f5") } else if calc.odd(y) { luma(248) } else { none },
  table.header(..cellules.pos().slice(0, if type(n) == int { n } else { n.len() }).map(strong)),
  ..cellules.pos().slice(if type(n) == int { n } else { n.len() }),
)

#block(width: 100%, fill: accent, inset: 14pt, radius: 4pt)[
  #set text(fill: white)
  #text(size: 19pt, weight: "bold")[Conforme by design] \
  #text(size: 11pt)[Une nuit au musée (2046) · équipe CNAM1-ING34 · Nuit de l'Info 2026]
]

#v(0.6em)
#block(width: 100%, fill: luma(243), inset: 10pt, radius: 3pt)[
  *Le jeu en bref.* Jeu sérieux sur l'addiction aux jeux d'argent : aucun argent réel, aucun compte, aucun formulaire. Seul le pseudonyme du Hall of Fame est saisi, volontairement.

  *Ce que nous avons choisi :*
  - *Mesure d'audience* : Umami auto-hébergé, sans cookie, exemptée de consentement. Donc aucun bandeau de consentement.
  - *Partage* : de simples liens vers LinkedIn, Bluesky et Mastodon. Rien n'est chargé avant le clic.
  - *Ressources* : tout est servi par notre serveur, aucune police, bibliothèque ni image tierce.
  - *Seul transfert hors UE* : les informations de la partie, envoyées à Anthropic (API Claude) pour les textes du croupier et de l'analyste.
]

= Le site

- *URL :* #link("https://ndi26.cnampagnon.fr/")
- *Accès aux statistiques :* #link("https://umami-ndi26.cnampagnon.fr/share/lACeguVBsqer09hg") (lien public, lecture seule)
- *Page conseillée pour la visite témoin :* #link("https://ndi26.cnampagnon.fr/") (accueil du jeu). La visite apparaît dans Umami en quelques secondes.

= Registre des traitements

#set text(size: 8.4pt)
#set par(justify: false)
#show table: set text(size: 8.2pt)
#tableau(
  (0.9fr, 1fr, 1.3fr, 0.9fr, 1.7fr, 1fr, 1.2fr),
  [Traitement], [Finalité], [Données], [Base légale], [Durée], [Destinataires / sous-traitants], [Transfert hors UE],
  [Partie de jeu], [Faire fonctionner le jeu, bilan de fin], [Identifiant aléatoire, solde, souvenirs, actions de jeu], [Intérêt légitime (service demandé)], [Mémoire vive et, si activée, base PostgreSQL de l'équipe ; détail effacé en fin de partie ; partie supprimée environ 2 h après sa création (purge toutes les 10 min)], [Équipe], [Non],
  [Hall of Fame], [Classement public des meilleurs scores], [Pseudonyme facultatif (16 car.), record de neurones, souvenirs, date], [Consentement (saisie volontaire)], [30 jours après le score (purge toutes les 10 min) ; mémoire et, si activée, base PostgreSQL], [Public], [Non],
  [Identifiant de partie dans le navigateur], [Retrouver sa partie au rechargement], [Identifiant aléatoire et indicateur « tuto vu » (`sessionStorage`)], [Strictement nécessaire (art. 82 loi Informatique et Libertés)], [Fermeture de l'onglet], [Aucun], [Non],
  [Croupier et analyste IA], [Générer les textes du jeu], [Seules les informations de la partie (événements de jeu, statistiques chiffrées) ; ni IP du joueur, ni identifiant de partie, ni pseudonyme, ni texte saisi], [Intérêt légitime], [30 jours maximum chez Anthropic (durée standard de l'API commerciale), puis suppression], [Anthropic (API Claude)], [Oui (États-Unis) ; clauses contractuelles types de l'UE (module 2) intégrées au DPA d'Anthropic],
  [Mesure d'audience], [Statistiques de fréquentation et d'usage du jeu], [Pages vues, référent, navigateur, appareil, pays, événements de jeu (voir section suivante) ; sans cookie], [Intérêt légitime ; exemptée de consentement], [13 mois maximum], [Instance Umami de l'équipe, hébergée sur le serveur de l'équipe (France)], [Non],
  [Journaux serveur], [Sécurité, diagnostic], [IP, date, URL, navigateur], [Intérêt légitime], [30 jours maximum], [Équipe, hébergeur (Matthieu Petterschmitt, France)], [Non],
)
#set text(size: 10pt)
#set par(justify: true)

Le serveur MCP (`/mcp`) et la version terminal (`curl`) utilisent les mêmes traitements « Partie de jeu » : aucune donnée supplémentaire.

= Choix de mesure d'audience : exemptée de consentement

- *Outil :* Umami, sans cookie ni identifiant persistant, script servi par notre instance (pas de service tiers publicitaire).
- *Pourquoi l'exemption :* finalité strictement statistique, données non recoupées avec d'autres traitements, pas de suivi entre sites, conformément aux conditions d'exemption de la CNIL pour la mesure d'audience. La CNIL (« Cookies : solutions pour les outils de mesure d'audience », 4 juillet 2025, art. 82 de la loi Informatique et Libertés) exempte les traceurs dont la finalité est « strictement limitée à la seule mesure de l'audience », pour le compte exclusif de l'éditeur, qui produisent des données statistiques anonymes, sans recoupement avec d'autres traitements, sans suivi entre sites et sans réutilisation par le fournisseur. Notre cas : Umami est auto-hébergé (pas de fournisseur qui réutilise les données), propre à ce seul site, sans cookie, et la durée de conservation est de 13 mois (la CNIL recommande 25 mois au plus pour les données). Les visiteurs en sont informés dans la politique de confidentialité (`/mentions-legales.html`).
- *Preuve :* aucun cookie déposé (onglet Stockage du navigateur vide hors `sessionStorage`), attribut `data-do-not-track` actif. Vérifié le 4 décembre 2026 : `curl -sI https://ndi26.cnampagnon.fr/` ne renvoie aucun en-tête `Set-Cookie`, et la page ne charge que des fichiers de notre domaine et le script Umami de notre instance (`umami-ndi26.cnampagnon.fr`, même serveur).

Événements envoyés par le client 3D uniquement (pas par `curl` ni MCP), définis dans `apps/client/src/mesure.ts` :

#tableau(
  2,
  [Événement], [Propriétés],
  [`partie-commencee`], [aucune],
  [`caisse-ouverte`], [type de caisse, nombre de nouveaux souvenirs],
  [`pari`], [jeu, résultat, nombre de souvenirs misés et perdus],
  [`faillite`], [nombre de souvenirs au musée],
  [`souvenir-detruit`], [rareté du souvenir cassé au casse-mémoire],
  [`fin-de-partie`], [issue, souvenirs, paris, caisses, durée en minutes],
)

Aucun identifiant de partie, aucun texte saisi. Umami rattache ces événements à la visite comme les pages vues. Avec « Ne pas me pister », rien n'est envoyé. La CNIL ne se prononce pas explicitement sur les événements personnalisés. Notre analyse : ces événements relèvent de l'analyse de l'usage du service (« analyse des contenus consultés », mesure de performance), car ils sont anonymes, agrégés, sans identifiant de partie ni donnée saisie, et ne sont ni recoupés ni réutilisés.

= Choix de partage : sans traceur

- Liens simples vers LinkedIn, Bluesky et Mastodon (`<a href>`), aucun script ni bouton embarqué du réseau social : rien n'est chargé avant le clic.
- *Preuve :* onglet Réseau du navigateur sur la page d'accueil, aucune requête vers un domaine de réseau social (le HTML de la page d'accueil ne référence que notre domaine et notre instance Umami).

= Hall of Fame : le classement public

Le Hall of Fame est la seule donnée que le joueur publie, et seulement s'il le décide.

- *Consentement :* le pseudonyme est facultatif et choisi à la création de la partie. Sans pseudonyme, la partie n'apparaît pas dans le classement. Aucun pseudonyme n'est généré ni déduit.
- *Données minimales :* pseudonyme de 16 caractères au plus (lettres, chiffres, espaces et `. _ ' -` seulement), meilleur solde de neurones, nombre de souvenirs, date du score. Pas d'e-mail ni de compte.
- *Ce qui est publié :* le rang, le pseudonyme, le record et le nombre de souvenirs, pour les 10 premiers, dans le jeu et sur #link("https://ndi26.cnampagnon.fr/classement"). L'identifiant de partie, utilisé en interne, n'est jamais affiché.
- *Durée :* 30 jours après le score, puis suppression automatique (purge toutes les 10 minutes) ; le classement garde au plus 1000 lignes.
- *Retrait anticipé :* sur demande par e-mail, avant les 30 jours (voir les mentions légales).
- *Pas d'autre usage :* le pseudonyme n'est envoyé ni à Umami ni à Anthropic.

= Protection des données dès la conception

- Pas de compte, pas de formulaire, pas de cookie.
- Toutes les ressources (Three.js, images, polices système) sont servies par notre serveur : aucune ressource tierce (pas de CDN, pas de Google Fonts).
- La télémétrie du jeu est anonyme, en mémoire, et effacée dès le bilan calculé.
- Les envois à l'API Claude ne contiennent que des chiffres et des événements de jeu.
- Les secrets (clé API, base de données) restent côté serveur, hors du dépôt Git.

= Comment le jury peut vérifier

Toutes ces vérifications sont reproductibles par le jury, sans accès à notre serveur.

#tableau(
  2,
  [Affirmation], [Vérification],
  [Aucun cookie], [`curl -sI https://ndi26.cnampagnon.fr/` : aucun en-tête `Set-Cookie`. Onglet Stockage du navigateur : seul `sessionStorage` est utilisé.],
  [Aucune ressource tierce], [Onglet Réseau du navigateur sur la page d'accueil : seules des requêtes vers `ndi26.cnampagnon.fr` et `umami-ndi26.cnampagnon.fr` (notre instance). La politique de sécurité du contenu (`Content-Security-Policy`) interdit tout autre domaine.],
  [Aucune requête avant le clic de partage], [Même onglet Réseau : aucune requête vers LinkedIn, Bluesky ou Mastodon tant qu'on ne clique pas.],
  [La mesure d'audience fonctionne], [Visiter la page conseillée, puis ouvrir le lien public Umami : la visite apparaît en quelques secondes.],
  [« Ne pas me pister » respecté], [Avec cette option activée dans le navigateur, la visite n'apparaît pas dans Umami (`data-do-not-track`).],
)

= Droits et contact

Responsable de la publication : Louis Hertschuh, #link("mailto:louis.hertschuh@gmail.com"). Hébergeur : Matthieu Petterschmitt (France). Les mentions légales et la politique de confidentialité complètes sont sur #link("https://ndi26.cnampagnon.fr/mentions-legales.html"). Le jeu ne permet pas d'identifier un joueur ; les droits d'accès, d'effacement et d'opposition s'exercent par e-mail, et la CNIL peut être saisie.
