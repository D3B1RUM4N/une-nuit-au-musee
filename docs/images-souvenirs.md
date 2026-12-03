# Images des souvenirs

Chaque souvenir a déjà une illustration SVG originale, générée par
`apps/server/scripts/illustrations.ts` (`pnpm illustrer`) : aucun droit tiers.

## Remplacer un dessin par une autre image

1. Déposer le fichier dans `apps/server/data/images/` (WebP, PNG, JPEG ou SVG).
2. Mettre son chemin dans le champ `image` du souvenir (`souvenirs.json`).
   `pnpm illustrer` ne réécrit pas un champ `image` modifié ainsi.

- Presque carré (512 × 500 px conseillé : le tableau recadre au centre, le bas est
  couvert par le titre), moins de 100 Ko.
- Images libres de droits ou faites par l'équipe, sans personne réelle reconnaissable.
- Pas de lien externe (RGPD). Une image absente n'empêche pas de jouer.

## Si vous préférez des images générées par IA

Modèle de consigne : « Illustration d'un objet imaginaire de musée en 2046 : [titre].
[description]. Style néon sur fond sombre, objet centré, format carré, sans texte,
sans personne réelle, sans marque. » Vérifier que les conditions de l'outil
autorisent la réutilisation, et noter l'outil dans les mentions légales.

| Fichier | Souvenir | Rareté |
| --- | --- | --- |
| `souvenir-2026-cafetiere-quantique.svg` | Cafetière à Intrication Quantique | commun |
| `souvenir-2026-clavier-auto-debogueur.svg` | Touche F13 Anti-Point-Virgule | commun |
| `souvenir-2027-pave-piezo-festif.svg` | Pavé Piézoélectrique de Piste de Danse | commun |
| `souvenir-2027-chaussette-gps.svg` | Chaussette Orpheline à Balise UWB | commun |
| `souvenir-2028-parapluie-aerodynamique.svg` | Parapluie à Champ de Force Ionique | commun |
| `souvenir-2028-banc-public-chauffant-compost.svg` | Banc Public Thermique à Compost | commun |
| `souvenir-2029-traducteur-mycelium.svg` | Décodeur de Réseau Mycorhizien | commun |
| `souvenir-2029-lunettes-sous-titres-irl.svg` | Monture de Sous-Titrage Universel | commun |
| `souvenir-2030-brique-algues-captantes.svg` | Brique Vivante en Bio-Béton d'Algues | commun |
| `souvenir-2030-velo-pliable-poche.svg` | Cadre de Vélo à Mémoire de Forme | commun |
| `souvenir-2031-oreiller-sommeil-polyphasique.svg` | Oreiller à Synchronisation Thêta | commun |
| `souvenir-2031-label-reparabilite-infinie.svg` | Poinçon Garanti 100 Ans | commun |
| `souvenir-2032-peinture-radiative-fraiche.svg` | Enduit Réflectif Infra-Rouge | commun |
| `souvenir-2033-bibliotheque-semences-quartier.svg` | Distributeur Automatique de Boutures | commun |
| `souvenir-2034-drone-pollinisateur-papier.svg` | Planeur Pollinisateur en Cellulose | commun |
| `souvenir-2035-cinema-holographique-plein-air.svg` | Projecteur à Brouillard de Rosée | commun |
| `souvenir-2028-batterie-sel-marin.svg` | Accumulateur Sodium-Eau de Mer | rare |
| `souvenir-2030-exosquelette-maraicher.svg` | Harnais Dorsal Pneumatique | rare |
| `souvenir-2032-cartouche-hydrogene-pateux.svg` | Cartouche d'Hydrogène Pâteux | rare |
| `souvenir-2033-ble-perenne-azote.svg` | Graine de Blé Pérenne Auto-Fertilisante | rare |
| `souvenir-2034-urne-consensus-liquide.svg` | Urne de Consensus Liquide | rare |
| `souvenir-2035-bacterie-plastivore-abysses.svg` | Bactérie Dépolymérase des Abysses | rare |
| `souvenir-2036-capsule-archivage-adn.svg` | Capsule d'Archivage sur ADN | rare |
| `souvenir-2037-cerf-volant-eolien-stratospherique.svg` | Cerf-Volant Éolien Haute Altitude | rare |
| `souvenir-2038-vaccin-universel-coronavirus.svg` | Patch Cutané Immunitaire Universel | rare |
| `souvenir-2039-symphonie-collaborative-planetaire.svg` | Pupitre Acoustique Sans Latence | rare |
| `souvenir-2040-robot-tri-urbain-biomimetique.svg` | Fourmi Mécanique de Recyclage Métallique | rare |
| `souvenir-2041-observatoire-neutrinos-portatif.svg` | Télescope à Neutrinos de Poche | rare |
| `souvenir-2036-dirigeable-cargo-solaire.svg` | Dirigeable Stratosphérique Zéro-Émission | epique |
| `souvenir-2037-chalutier-magnetique-orbital.svg` | Chalutier Magnétique Orbital | epique |
| `souvenir-2038-membrane-osmotique-solaire.svg` | Membrane Osmotique Solaire | epique |
| `souvenir-2039-tissu-myoelectrique-regeneratif.svg` | Tissu Myoélectrique Régénératif | epique |
| `souvenir-2040-charte-communs-numeriques.svg` | Charte Mondiale des Communs Numériques | epique |
| `souvenir-2041-processeur-neuromorphique.svg` | Processeur Hybride à Faible Empreinte | epique |
| `souvenir-2042-foret-urbaine-verticale-autonome.svg` | Tour-Canopée Régénératrice | epique |
| `souvenir-2043-universite-ouverte-universelle.svg` | Passeport du Savoir Sans Frontières | epique |
| `souvenir-2042-traite-sanctuaire-planetaire.svg` | Traité du Sanctuaire Continents-Océans | legendaire |
| `souvenir-2044-coeur-fusion-aneutronique.svg` | Cœur de Fusion Aneutronique | legendaire |
| `souvenir-2045-interface-acoustique-cetaces.svg` | Interface Acoustique Cétacés-Humains | legendaire |
| `souvenir-2046-prompt-originel-nuit-info.svg` | Le Prompt Originel de la 20e Édition | legendaire |
