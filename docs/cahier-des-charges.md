# Cahier des Charges Fonctionnel (V5) : Une nuit au musée (2046)

> Copie du cahier des charges de l'équipe (doc partagé, version du 3 décembre 2026),
> pour donner le contexte aux Claude qui travaillent en relais.
> En cas de doute, les décisions récentes notées dans HANDOFF.md et CLAUDE.md priment.
> Les éléments marqués **[V4]** sont des ajouts ou corrections par rapport à la V3.
> Les éléments marqués **[À DÉCIDER]** étaient des questions ouvertes au moment de la rédaction.
> **[V5]** (4 décembre 2026) : décisions prises pendant le développement et état
> d'avancement de chaque exigence (section 10).

## 1. Contexte et objectif du projet

- **Nature du projet :** Serious Game (jeu sérieux) développé pendant la Nuit de l'Info 2026, en réponse au sujet national « Musée 2026 » et à des défis partenaires (section 6).
- **Univers :** En 2046, le joueur doit reconstituer le musée des souvenirs de l'humanité entre 2026 et 2046 : exploits, découvertes, inventions, mais aussi mèmes d'internet. Le musée est le cœur du jeu ; le casino n'est qu'un support pour le remplir.
- **Objectif pédagogique :** Exposer et tester les mécanismes d'addiction aux jeux de hasard (gambling) et aux micro-récompenses (loot boxes), amplifiés par la persuasion d'une intelligence artificielle.
- **Aucun argent réel :** à aucun moment (exigé par le défi CGI).
- **[V4] Durée de partie cible :** 10 à 15 minutes, pour qu'un membre du jury puisse atteindre une fin.
- **[V4] Contraintes :** 10 h de développement, 5 comptes Claude dans l'équipe. Défis partenaires visés : voir section 6.

## 2. Économie et ressources

- **Monnaie (Neurones) :** capital initial attribué au démarrage de la partie (fixé par simulation : 2000).
- **Collectibles (Souvenirs) :** effigies d'exploits futurs de l'humanité ou de mèmes d'internet, datées entre 2026 et 2046, définies par un titre, un visuel/texte, un niveau de rareté et une valeur fixe en neurones.
- **Gestion des doublons :** tout souvenir obtenu en double est automatiquement détruit et converti en neurones à hauteur de 50 % de sa valeur, plafonné à 50 % du prix payé pour ce souvenir (sinon racheter des caisses pleines de doublons rapporterait des neurones). Caisses : Bronze 1 souvenir (40), Argent 2 souvenirs (100), Or 6 souvenirs (240).
- **[V4] Mises :** mise minimale et mise maximale définies pour chaque mini-jeu. [À DÉCIDER : autoriser le « tout miser » ou non]
- **[V5] Mises :** une mise minimale (10) et une maximale (1000) communes aux 4 jeux. Pas de bouton « tout miser » : on peut miser tout son solde s'il est sous 1000.
- **[V4] Équilibrage :** la victoire doit être atteignable en 10 à 15 minutes, mais le joueur doit passer au moins une fois par la mise d'un souvenir (F4). Pistes :
  - Prix des caisses réglés pour que la faillite soit probable, sans être forcée ni systématique (taux cible fixé par simulation).
  - Garantie anti-doublons : après N doublons d'affilée, la caisse suivante donne forcément un souvenir manquant, pour que la fin reste atteignable.
  - Un script de simulation pour vérifier la durée moyenne d'une partie.
  - L'écran de vérité (F7) révèle ces réglages au joueur.
- **[V4] Contenu :** la liste des souvenirs (titres, raretés, valeurs, visuels) est définie à part, par l'équipe.
- **[V5] Contenu :** 40 souvenirs écrits par l'équipe, en 7 catégories (ajout de « écologie » et « société »). Répartition 16 communs, 12 rares, 8 épiques, 4 légendaires. Les valeurs suivent des fourchettes par rareté : commun 50-99, rare 100-249, épique 250-499, légendaire 500-1000. Chaque souvenir a une illustration SVG originale, générée par `pnpm illustrer` et remplaçable (`docs/images-souvenirs.md`).

### [V4] Format des souvenirs (textes générés avec Gemini, images choisies par l'équipe)

Un seul fichier `souvenirs.json` : une liste d'objets, un par souvenir.

> Ce format a évolué depuis (catégories, fourchettes de valeurs, répartition) : la référence à jour est la section « Format des souvenirs » de CLAUDE.md et le schéma `Souvenir` de `@musee/shared`.

Format initial, 40 souvenirs :

| Rareté | Nombre | Valeur (neurones) |
| --- | --- | --- |
| commun | 20 | 50 |
| rare | 12 | 150 |
| épique | 6 | 400 |
| légendaire | 2 | 1000 |

| Champ | Contenu |
| --- | --- |
| id | identifiant court, sans espace (ex. `premier-pas-mars`) |
| titre | 60 caractères maximum |
| annee | entre 2026 et 2046 |
| categorie | exploit, decouverte, invention, culture, meme |
| rarete | commun, rare, epique, legendaire |
| valeur | selon la rareté (tableau ci-dessus) |
| description | 2 phrases, 280 caractères maximum, affichées dans la vitrine |
| replique_croupier | une phrase que le croupier peut dire quand le souvenir sort d'une caisse |
| image | chemin local (ex. images/premier-pas-mars.webp). Pour le défi RGPD, les images sont téléchargées et servies par notre serveur, jamais chargées depuis un site tiers. Images libres de droits. |
| ascii | dessin en caractères de 10 lignes et 40 colonnes maximum, pour la version curl |

```json
[
  {
    "id": "premier-pas-mars",
    "titre": "Premiers pas humains sur Mars",
    "annee": 2039,
    "categorie": "exploit",
    "rarete": "legendaire",
    "valeur": 1000,
    "description": "Une équipe internationale pose le pied sur Mars. La retransmission bat tous les records d'audience.",
    "replique_croupier": "Mars dans ta poche. Imagine ce que tu gagnerais au tour suivant...",
    "image": "images/premier-pas-mars.webp",
    "ascii": "  _O_\n   |  ~ MARS 2039 ~\n  / \\"
  }
]
```

## 3. Besoins fonctionnels (mécaniques de jeu)

### F1. Le Musée (progression et collection)

- Grille d'exposition affichant les souvenirs débloqués et les emplacements manquants (visuellement grisés ou verrouillés pour stimuler l'envie de complétion).
- Jauge de progression globale (ex. : X / Y souvenirs retrouvés).
- **[V4] Présentation des souvenirs :** chaque souvenir est un tableau accroché dans le musée 3D. Son cadre et sa décoration dépendent de la rareté (ex. cadre simple pour un commun, cadre doré éclairé et particules pour un légendaire).
- **[V5]** Les 40 tableaux sont accrochés sur un mur courbe au fond du hall. Un emplacement vide affiche un « ? ». Le cadre prend la couleur de la rareté et s'illumine à partir de rare. Un clic sur un tableau ouvre sa fiche.

### F2. Boutique et ouverture de caisses (loot boxes)

- Catalogue de caisses réparties par paliers de rareté (coût croissant, probabilités de loot rare plus élevées).
- Séquence d'ouverture addictive : défilement façon roulette des récompenses possibles, ralentissement progressif, flashs lumineux, effets de particules et montée sonore crescendo.
- **[V5] Ouverture façon loot box :** une bande de cartes défile sous un repère et ralentit jusqu'au souvenir tiré ; pour les caisses Argent et Or, les autres cartes se retournent ensuite. La bande est décorative et truquée comme les vraies : un légendaire s'arrête presque toujours juste à côté du repère. L'écran de vérité révèle ce trucage, avec ceux de la machine et des effets de gain.
- **[V4] Offres limitées :** caisses « exclusives » avec compte à rebours pour créer une fausse urgence.
  - **[V5] Pas encore fait.** Piste : une caisse « exclusive » à durée limitée au comptoir, dont l'écran de vérité révèle qu'elle a exactement les mêmes probabilités qu'une caisse normale.
- (Le bonus quotidien a été retiré : le jeu n'a pas vocation à être rejoué le lendemain.)

### F3. Espace Casino / Gambling (4 mini-jeux)

Le joueur mise un montant de neurones (entre la mise minimale et la mise maximale) sur l'un des 4 jeux :

1. **Tickets à gratter :** révélation progressive de zones cachées pour aligner des symboles multiplicateurs.
2. **Roue de la fortune :** roue segmentée (multiplicateurs de mise et cases « perte »).
3. **Roulette (Rouge / Noir) :** pari binaire rapide (quitte ou double).
4. **Machine à sous :** levier interactif déclenchant 3 rouleaux et des combinaisons de jackpot.

- **[V4] Espérance négative :** chaque jeu a un avantage de la maison défini et documenté (retour au joueur affiché dans l'écran de vérité).
- (Les « pertes déguisées en gains » ont été écartées par l'équipe.)

### F4. Mise de souvenirs

- **[V4] Condition d'activation :** à tout moment, le joueur peut ajouter un ou plusieurs souvenirs à sa mise en neurones pour miser plus. Quand le solde est inférieur à la mise minimale, miser un souvenir devient la seule façon de continuer.
- **Mécanique :** le joueur sélectionne un souvenir de son musée pour le parier sur l'un des 4 mini-jeux (mise = valeur en neurones du souvenir).
- **Résolution :**
  - Victoire : conservation du souvenir + gain de sa valeur en neurones.
  - Défaite : le souvenir est retiré du musée et redevient un emplacement vide. Il peut être regagné dans une caisse, avec de la chance.
- **[V4] Mise mixte (neurones + souvenirs) :** les souvenirs misés sont convertis en neurones à leur valeur et s'ajoutent à la mise ; le gain ou la perte se calcule sur la mise totale. À la fin du jeu, pour chaque souvenir misé : si le solde couvre sa valeur, elle est déduite et le joueur récupère le souvenir ; sinon, il garde le reste de ses neurones et le souvenir est perdu.

### F5. Intelligence artificielle générative (double rôle)

**Rôle 1 : le Croupier Manipulateur (temps réel)**

- Génère des répliques courtes et contextuelles après les actions du joueur (gains, défaites, ouverture de caisse, solde faible).
- Exploite les biais cognitifs : flatterie lors des gains, minimisation des pertes (« C'était si proche, retente »), incitation explicite à parier ses souvenirs en cas de faillite.
- **[V4] Biais supplémentaires :** coût irrécupérable (« tu as déjà dépensé 800 neurones, ce serait dommage d'arrêter »), erreur du joueur (« la roue va forcément tomber sur rouge maintenant »).
- **[V4] Garde-fous :** prompt système qui maintient le croupier dans son rôle de personnage fictif, sans propos réellement blessants ni hors sujet.
- **[V5]** Chaque souvenir a sa propre réplique, écrite par l'équipe, que le croupier dit quand il sort d'une caisse. Le client 3D affiche d'abord la réplique écrite, puis la remplace par celle de l'IA quand elle arrive : le jeu n'attend jamais l'API.

**Rôle 2 : l'Analyste Comportemental (fin de partie)**

- Enregistre silencieusement la télémétrie de la session.
- Génère un bilan psychologique personnalisé et critique sur l'écran de fin pour sensibiliser le joueur à son propre comportement face au jeu.
- **[V4] Indicateurs :**
  - Nombre total de paris et de caisses ouvertes.
  - Taux de prise de risque : mise moyenne / solde au moment de la mise.
  - Acharnement : mise qui augmente juste après une défaite.
  - Nombre de souvenirs sacrifiés et perdus.
  - Neurones dépensés au total vs valeur des souvenirs obtenus.
  - Temps de jeu et utilisation (ou non) du bouton « Arrêter ».
- **[V4] Données :** la télémétrie est liée à une partie anonyme, gardée en mémoire sur le serveur et effacée à la fin de la partie. Seul un résumé chiffré est envoyé à l'API Claude.

**[V4] Technique IA :** API Claude, avec une consommation volontairement limitée.

- **Croupier :** le plus petit modèle Claude rapide, réponses de 1 à 2 phrases, appelé seulement sur les événements clés (gros gain, grosse perte, faillite, caisse rare), pas à chaque mise.
- **Répliques écrites à l'avance** pour les autres événements, et en secours si l'API est lente ou indisponible.
- **Prompt système fixe** mis en cache pour réduire le coût des appels répétés.
- **Analyste :** un seul appel en fin de partie, avec un résumé chiffré de la télémétrie.
- **Clé API** uniquement côté serveur, jamais dans le code client.

### F6. Conditions de fin de partie

- **Victoire (100 % du musée complété) :** scène de fin victorieuse accompagnée des statistiques globales et du diagnostic IA.
- **[V4] Défaite (Game Over) :** solde de neurones inférieur à la mise minimale ET musée totalement vide. Scène de fin illustrant la perte totale, accompagnée du diagnostic IA. (Correction : la V3 exigeait un solde à 0, ce qui pouvait bloquer la partie.)
- **[V4] Abandon volontaire :** bouton « Arrêter et partir » visible en permanence. Il mène à l'écran de fin et compte comme la meilleure issue dans le diagnostic.

### [V4] F7. Écran de vérité (toutes les fins)

- Affiche les vraies probabilités et l'espérance de chaque jeu et de chaque caisse.
- Indique ce que la collection complète aurait coûté en moyenne en neurones.
- Compare la situation finale du joueur avec celle qu'il aurait eue sans jouer au casino.
- Mentionne une ressource d'aide réelle (Joueurs Info Service).
- **[V5]** Le coût moyen de la collection se calcule sur la valeur moyenne de chaque rareté. La comparaison « sans casino » (ce que le joueur aurait eu en n'achetant que des caisses) n'est **pas encore affichée**.

## 4. Exigences non fonctionnelles : design « addictif » (UX/UI)

- **Stimulation sensorielle (juice) :** néons, lumières clignotantes, vibrations d'écran, effets de presque-gain (near-miss sur la roue ou les rouleaux), feedbacks sonores permanents.
- **Direction artistique :** ambiance sombre futuriste/casino (2046) mettant en valeur les couleurs vives des raretés et des alertes de gain.
- **Performance IA :** les réponses du croupier doivent être rapides (ou affichées de manière asynchrone) pour ne jamais casser le rythme du jeu.
- **[V5] Direction artistique retenue : « casino moderne »**, plus sobre que les néons. Palette : velours bordeaux, feutre vert, laiton doré et ivoire. Les titres utilisent les polices à empattements du système (aucune police téléchargée).
  - La scène est un **hall circulaire**. Au centre, le podium des caisses, surmonté de l'hologramme « 2046 ».
  - Les 4 jeux sont en taille réelle autour du podium, chacun sur son socle : table de roulette avec cylindre, grande roue, machine à sous à levier, pupitre de ticket à gratter. Une borne d'arcade mène au casse-briques.
  - Quand on choisit un jeu, la caméra s'y déplace en arc. Le jeu reste visible pendant que le panneau de mise s'ouvre à côté.
  - Les animations 3D montrent le résultat décidé par le serveur : la bille tombe dans la bonne case, les rouleaux s'arrêtent un par un, le dernier traînant en cas de presque-gain, et les cases du ticket se découvrent.
  - Choix de la mise : curseur, jetons (+10 à +500, Tapis), jauge « potentiel » et gain maximal possible. Une grosse mise fait pulser le panneau et s'annonce par un son et des étincelles sur le jeu. La jauge dit vrai sur le montant, mais pas sur les chances (révélé dans l'écran de vérité).
  - Gains en 4 paliers : petit, beau gain, gros gain, jackpot. Plus le palier est haut, plus il y a de pièces qui tombent, de flashs et de pluie d'or, et plus le compteur qui monte et les lumières durent longtemps.
  - Vue « Mon musée » : les jeux s'effacent, la caméra fait face au mur des souvenirs et la liste reste à côté. Chaque souvenir obtenu a une lueur de sa rareté.
  - Roulette européenne complète : tapis cliquable (plein, cheval, transversale, carré, sixain, douzaine, colonne, rouge/noir, pair/impair, manque/passe), paiements du casino (35 contre 1 au plein…), même espérance 36/37 pour tous les paris. Au terminal : `/roulette` et `pari=...&numeros=...`. Le « presque » d'un pari sur les numéros : la bille s'arrête sur une case voisine, sur le cylindre, d'un numéro joué.
  - Comptoir : trois coffrets illustrés (bronze, argent, or avec gemmes), avec prix, nombre de souvenirs et barre des vraies chances par rareté.
  - Défaite : voile rouge, montant perdu qui s'effondre, lumières qui baissent, bouton « Rejouer » au centre de l'écran.
  - **[À VALIDER PAR L'ÉQUIPE] Le croupier retient le joueur :** quand le joueur quitte une table (ou clique « Arrêter et partir ») juste après une défaite, le croupier surgit face à lui, les mains sur ses épaules : « Tu es sûr de vouloir partir sur une défaite ? ». Façon jumpscare : le croupier 3D de la scène s'accroupit à son poste, saute sur le joueur bras tendus jusqu'à remplir l'écran (flash, accord dissonant, secousse), puis l'attrape par les épaules : la caméra tremble légèrement pendant une demi-seconde. Personnage de dessin animé, sans image gore, sans mouvement en mode « Réduire les effets ». L'écran de vérité l'explique (pression au moment d'arrêter).
  - Effets « bling-bling » : bandes LED dorées, lustres, projecteurs, paillettes. Pluie d'or et lumières qui s'emballent sur un gain, une caisse épique ou une victoire.

## [V4] 5. Exigences non fonctionnelles : sécurité, éthique et technique

- **Photosensibilité :** avertissement au lancement et option pour réduire flashs, vibrations et sons.
  - **[V5]** Bouton « Réduire les effets », dès l'accueil et pendant la partie. Il coupe projecteurs, paillettes, flashs et animations, et rend les déplacements de caméra instantanés. Le réglage système « réduire les animations » est respecté. Les clignotements restent sous 3 par seconde.
- **Avertissement de départ :** court écran expliquant qu'il s'agit d'un jeu sérieux sur l'addiction, sans argent réel.
- **[V4] Plateforme et gameplay :** jeu en 3D, jouable dans le navigateur, en point and click.
  - Une seule scène 3D : le hall du musée en 2046, avec les souvenirs d'un côté et le casino de l'autre. **[V5]** Hall circulaire : les souvenirs au fond, le casino au centre et autour.
  - Tout se fait à la souris : clic sur un tableau pour voir un souvenir, sur une machine pour jouer, sur le comptoir pour acheter une caisse.
  - **[V5]** Une barre de navigation en bas (Hall, Caisses, jeux, Mon musée, Arcade) offre les mêmes actions au clavier et au lecteur d'écran. Le jeu est aussi jouable sur mobile : le tir du casse-briques se fait au doigt.
  - Le croupier est un personnage ou un hologramme dans la scène ; ses répliques s'affichent en bulle.
  - Les mises, les menus et les résultats restent en 2D par-dessus la 3D.
  - Moteur : Three.js.
- **Langue :** français.
- **Compatibilité :** doit fonctionner sur Ubuntu (postes et serveur).

## [V4] 6. Défis partenaires visés

Tous les défis sont visés.

| Défi | Partenaire | Ce qui est demandé | Réponse du jeu |
| --- | --- | --- | --- |
| [All in sur l'expérience utilisateur](https://www.nuitdelinfo.com/defis/01a231bc-3fea-7c6d-a36e-69908c2c7d69) | CGI | Mécanique casino intégrée au projet principal, composante IA utile, aucun argent réel ; bonus si démo en ligne | Tout le jeu : casino, caisses, croupier IA, diagnostic |
| [Casse-site](https://www.nuitdelinfo.com/defis/01a21886-6d95-7ee9-972f-0a2a1b2b027d) | Capgemini | Une version originale du casse-briques, jugée sur l'originalité et le fun, démo de 5 min | Mini-jeu à part, sans effet sur la partie : un casse-briques dont les briques font tomber des souvenirs |
| [curl-moi ça](https://www.nuitdelinfo.com/defis/01a22bfb-7700-71ba-8812-1cc70aa7f82b) | Othila Academy | Le site renvoie une version texte (text/plain, 80 colonnes) quand on l'appelle avec curl | Le jeu entier est jouable au terminal : chaque action est une URL |
| [IA qu'à demander](https://www.nuitdelinfo.com/defis/01a21d6c-59ac-7989-829e-9b1e89e6bf0b) | Cyberg | Serveur MCP branché sur le site, au moins 3 tools dont un qui agit, un README | Tools : consulter le musée, ouvrir une caisse, miser |
| [Conforme by design](https://www.nuitdelinfo.com/defis/01a2313a-b91a-7577-8e83-b811bdd552c9) | La Nuit de l'Info (IUT de Bayonne) | Site conforme au RGPD dès la conception : mentions légales propres au site, partage vers 2 réseaux, mesure d'audience qui marche, aucun traceur avant consentement ; PDF de 4 pages maximum | Mesure d'audience sans cookie (Umami), aucune ressource tierce, documents écrits pour ce jeu |

Conséquence : toute la logique du jeu vit sur le serveur, pas dans le navigateur.

### Architecture commune

- **Serveur de jeu :** seul détenteur de l'état de la partie et de la clé API Claude. Tous les tirages aléatoires se font côté serveur.
- **Une seule API d'actions**, utilisée par trois clients : le client 3D (point and click), le terminal (mêmes URL, text/plain sur 80 colonnes pour curl), le serveur MCP.
- **Session au terminal :** l'identifiant de partie passe dans l'URL.
- **Casse-briques au terminal :** version résolue en un coup (angle et force du tir dans l'URL).
- **Accessibilité :** la version texte sert aussi d'alternative pour les lecteurs d'écran (« musée ouvert à toutes et tous » du sujet national).

### Infrastructure

- **Serveur avec Docker :** le jeu et le serveur MCP tournent dans des conteneurs. L'instance Umami existe déjà.
- **Dépôt Git :** la CI/CD est mise en place par un humain de l'équipe. Les Claude n'y touchent pas.
- **Adresse du site :** https://ndi26.cnampagnon.fr/

### Conformité RGPD

- **Mesure d'audience sans cookie :** instance Umami de l'équipe, à déclarer dans le registre des traitements. Le jury vérifie en direct que sa visite apparaît dans les statistiques.
- **Boutons de partage** vers au moins deux réseaux, en simples liens, sans script tiers.
- **Aucune ressource tierce qui pose des traceurs :** polices, modèles 3D et bibliothèques servis par notre serveur.
- **Mentions légales et politique de confidentialité** écrites pour ce jeu, qui déclarent tout ce qu'il fait réellement, y compris l'envoi de résumés de partie à l'API Claude.
- **PDF de 4 pages maximum :** URL du site, accès aux statistiques, registre des traitements, justification des choix.
- **Point de vigilance :** chaque contradiction entre les documents et le site coûte des points.

## [V4] 7. Périmètre prioritaire

1. **Indispensable :** scène 3D cliquable, musée, boutique de caisses, roulette et machine à sous, mise de souvenirs (F4), fins de partie, croupier IA.
2. **Important :** diagnostic IA, écran de vérité, sons et effets visuels.
3. **Si le temps le permet :** roue de la fortune, tickets à gratter, défis partenaires secondaires.

## [V4] 8. Organisation du travail entre les Claude

**Décision :** relais d'un seul Claude à la fois. Quand un compte approche de sa limite, il passe la main au suivant, sur un autre PC. Le dépôt Git sert de canal de transmission (CLAUDE.md pour le stable, HANDOFF.md pour l'état du relais). Avant chaque passation, le Claude teste lui-même le jeu. Entre les relais, les humains jouent pour repérer les bugs, choisissent les images, s'occupent de la CI/CD et relisent le PDF RGPD.

## 9. Réponses de l'équipe aux dernières questions

- Les 40 souvenirs et la répartition par rareté : validés.
- Images : libres de droits, cherchées par l'équipe.
- Cette version est « figée », mais elle peut encore évoluer légèrement.
- Architecture technique décidée ensuite : TypeScript, Fastify, découpage SOLID, monorepo pnpm (voir CLAUDE.md).

## [V5] 10. État d'avancement (4 décembre 2026)

Site en ligne : https://ndi26.cnampagnon.fr. Chaque fusion dans `main` est déployée automatiquement.

### Fonctionnalités

| Exigence | État | Remarque |
| --- | --- | --- |
| F1 Musée, grille, jauge | Fait | Mur courbe 3D, compteur dans l'en-tête, panneau « Mon musée » |
| F2 Caisses et ouverture | Fait | Défilement qui ralentit, flashs, particules, sons |
| F2 Offres limitées | **À faire** | Voir F2 |
| F3 Les 4 mini-jeux | Fait | Animés en 3D, avantage de la maison dans `/verite` |
| F4 Mise de souvenirs, mise mixte | Fait | Seule issue sous la mise minimale |
| F5 Croupier IA | Fait | Répliques écrites en secours ; **à essayer avec une vraie clé API en ligne** |
| F5 Analyste IA | Fait | Indicateurs de la V4, un seul appel ; repli écrit sans clé |
| F6 Fins (victoire, défaite, abandon) | Fait | Mise en scène 3D : pluie d'or ou musée qui s'éteint |
| F7 Écran de vérité | Presque | Manque la comparaison « sans casino » |
| Avertissement et photosensibilité | Fait | Voir section 5 |
| Mobile | Fait | Vérifié seulement en émulation : **à essayer sur de vrais téléphones** |

### Défis partenaires

| Défi | État | Reste à faire |
| --- | --- | --- |
| CGI : All in sur l'UX | Fait | Démo en ligne disponible |
| Capgemini : Casse-site | Fait | « Casse-mémoire » dans « Mon musée » : les briques sont les souvenirs du joueur, chaque brique cassée est détruite pour de bon et rachetée à moitié prix (revendre sa mémoire pour jouer). Page `/casse-briques` (sans effet) et tir en un coup au terminal conservés |
| Othila : curl-moi ça | Fait | Partie complète au terminal (`apps/server/scripts/partie-curl.sh`) |
| Cyberg : IA qu'à demander | Fait | Serveur MCP sur `/mcp`, avec les tools de la V4 et un README |
| Conforme by design | Presque | Compléter les `[À COMPLÉTER]` des mentions légales, puis écrire le PDF de 4 pages (brouillon : `docs/rgpd-brouillon.md`) |

### Technique (ajouts depuis la V4)

- Les parties sont recopiées dans **Postgres** si `DATABASE_URL` est défini. Elles survivent donc à un redéploiement. Sans base, elles restent en mémoire, et elles sont purgées au bout de 10 minutes.
- **Événements Umami** anonymes : partie commencée, caisse ouverte, pari, faillite, fin de partie. Aucun identifiant n'est transmis.
- Politique de sécurité du contenu (CSP), compression, cache des fichiers. Three.js n'est chargé qu'après l'accueil.

### Décisions encore ouvertes

- **Capital de départ.** 1800 neurones (2000 avant : une partie test au MCP montait à 39/40 en 15 caisses sans jamais jouer), Bronze 40, Argent 100 pour 2 souvenirs : le joueur type gagne dans ~51 % des parties (en ~64 actions), 87 % passent par la faillite (acceptée) ; caisses seules : 0 % de victoire, musée moyen 34/40 en Bronze, 29 en Argent, 32 en Or, il faut donc passer par le casino (`pnpm simuler`).
- **Offres limitées (F2) et comparaison « sans casino » (F7)** : à faire, ou à retirer du périmètre.
- **Clé API Claude** à poser sur le serveur (`ANTHROPIC_API_KEY`). En ligne, le croupier ne répond pour l'instant qu'avec ses répliques écrites.
