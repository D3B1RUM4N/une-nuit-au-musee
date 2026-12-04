# Images des souvenirs

Chaque souvenir a déjà une illustration SVG originale, générée par
`apps/server/scripts/illustrations.ts` (`pnpm illustrer`) : aucun droit tiers.
Style : l'objet seul, cerné d'un trait sombre, sous un projecteur, sans légende.

Les souvenirs épiques et légendaires ont en plus un objet 3D
(`apps/client/src/scene/Objets3D.ts`) : il remplace l'image sur le mur du musée,
dans la fiche et à l'ouverture des caisses. L'image sert de repli.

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
| `souvenir-2026-eclipse-12-aout.svg` | Lunettes de l'éclipse totale du 12 août 2026 | commun |
| `souvenir-2026-euro-bulgare.svg` | Pièce euro bulgare au Cavalier de Madara | commun |
| `souvenir-2026-pizza-nuit-info.svg` | Dernière part de pizza froide de la Nuit de l'Info | commun |
| `souvenir-2026-ski-alpinisme-milan-cortina.svg` | Peau de phoque du premier ski-alpinisme olympique | commun |
| `souvenir-2026-wikipedia-25-ans.svg` | Bougie « [réf. nécessaire] » des 25 ans de Wikipédia | commun |
| `souvenir-2027-chaussette-gps.svg` | Chaussette orpheline à balise ultra-large bande | commun |
| `souvenir-2027-eclipse-louxor.svg` | Chronomètre de l'éclipse de Louxor : 6 min 23 s | commun |
| `souvenir-2027-sifflet-annonce-var.svg` | Sifflet de l'arbitre qui annonçait la vidéo | commun |
| `souvenir-2028-caillou-compagnie-connecte.svg` | Caillou de compagnie connecté | commun |
| `souvenir-2029-pigeon-cle-usb.svg` | Clé USB du pigeon qui a battu la 6G | commun |
| `souvenir-2029-tiroir-a-cables.svg` | Tiroir à câbles enfin vidé | commun |
| `souvenir-2030-mixtape-cassette.svg` | Mixtape du grand retour de la cassette | commun |
| `souvenir-2031-captcha-inverse.svg` | CAPTCHA inversé : « Prouvez que vous êtes un robot » | commun |
| `souvenir-2031-dernier-ticket-de-caisse.svg` | Dernier ticket de caisse imprimé | commun |
| `souvenir-2034-baskets-centenaire-marathon.svg` | Baskets de la centenaire du marathon de Paris | commun |
| `souvenir-2035-retraite-123456.svg` | Plaque commémorative du mot de passe « 123456 » | commun |
| `souvenir-2026-coupe-du-monde-48.svg` | Ballon de la première Coupe du monde à 48 équipes | rare |
| `souvenir-2027-dent-dinosaure-enfant.svg` | Dent de dinosaure trouvée par une enfant de 8 ans | rare |
| `souvenir-2028-echarpe-bleues-stade-de-france.svg` | Écharpe des Bleues au Stade de France plein | rare |
| `souvenir-2029-apophis-selfie.svg` | Selfie avec l'astéroïde Apophis | rare |
| `souvenir-2030-coupe-du-monde-centenaire.svg` | Billet du Mondial du centenaire, sur trois continents | rare |
| `souvenir-2030-oreillettes-mariage-traduit.svg` | Oreillettes du mariage sans langue commune | rare |
| `souvenir-2032-casquette-breaking-brisbane.svg` | Casquette du retour du breaking aux Jeux | rare |
| `souvenir-2033-filtre-lapin-ministre.svg` | Filtre lapin du ministre en visioconférence | rare |
| `souvenir-2034-chorale-million-voix.svg` | Partition de la chorale d'un million de voix | rare |
| `souvenir-2035-corde-cordee-aveugle.svg` | Corde de la première cordée aveugle au Mont-Blanc | rare |
| `souvenir-2036-saumon-seine-paris.svg` | Premier saumon pêché sous la tour Eiffel | rare |
| `souvenir-2038-bug-an-2038.svg` | Horloge figée au 13 décembre 1901 | rare |
| `souvenir-2026-artemis-ii.svg` | Écusson de l'équipage d'Artemis II | epique |
| `souvenir-2031-ballon-france-championne-rugby.svg` | Ballon de la France championne du monde de rugby | epique |
| `souvenir-2031-robot-danseur-trend.svg` | Le robot danseur de la trend #PasCapable | epique |
| `souvenir-2033-palme-film-telephone.svg` | Palme d'or du premier film tourné au téléphone | epique |
| `souvenir-2034-billet-tgv-hydrogene.svg` | Billet du premier TGV à hydrogène | epique |
| `souvenir-2036-medaille-100m-9s49.svg` | Médaille d'or du 100 m couru en 9 s 49 | epique |
| `souvenir-2039-coeur-imprime-3d.svg` | Cœur imprimé en 3D, le premier greffé | epique |
| `souvenir-2040-couche-ozone-refermee.svg` | Le trou de la couche d'ozone, refermé | epique |
| `souvenir-2039-premiers-pas-mars.svg` | Premiers pas humains sur Mars | legendaire |
| `souvenir-2044-fin-du-paludisme.svg` | Dernier flacon de vaccin contre le paludisme | legendaire |
| `souvenir-2045-ampoule-fusion.svg` | Ampoule allumée par la première centrale à fusion | legendaire |
| `souvenir-2046-prompt-originel-nuit-info.svg` | Le prompt originel de la Nuit de l'Info 2026 | legendaire |
