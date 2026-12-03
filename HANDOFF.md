# HANDOFF — état du relais

À réécrire par chaque Claude avant de passer la main.

## Dernier relais

- Relais n°1 (Claude, 3 déc. 2026 soir) — socle du projet.

## Fait

- Dépôt, CLAUDE.md, structure des dossiers, `.env` (non versionné) et `.env.example`.
- Moteur de jeu pur (`server/game/engine.js`) : caisses avec garantie
  anti-doublons, 4 mini-jeux (roulette, machine, roue, grattage), mise mixte
  neurones + souvenirs, fins (victoire, défaite, abandon), télémétrie.
- Réglages centralisés dans `server/game/config.js`.
- 40 souvenirs PROVISOIRES dans `server/data/souvenirs.json` + validateur
  (`npm run valider-souvenirs`).
- Tests du moteur (`npm test`).

## En cours / à faire (dans l'ordre)

1. Serveur HTTP + rendu texte curl (80 colonnes) + écran de vérité.
2. Croupier IA (API Claude, repli écrit) et analyste de fin.
3. Script `scripts/partie-curl.sh` et `scripts/simuler.js` (réglage économie).
4. Client 3D Three.js (point and click), Three.js servi en local.
5. Serveur MCP (au moins 3 tools, dont un qui agit) + README de branchement.
6. Casse-briques à part (souvenirs qui tombent, sans effet sur la partie).
7. RGPD : mentions légales, politique de confidentialité, Umami, partage.

## Décisions prises

- Pas de framework HTTP (node:http) : zéro dépendance pour le socle.
- Parties en mémoire (`store.js`). Postgres disponible via `DATABASE_URL`
  (dans `.env`, jamais commité) si on veut persister plus tard.
- La mise maximale (`miseMax`) ne porte que sur les neurones, pas sur les souvenirs.

## Bugs connus

- Aucun pour l'instant.

## Services externes (pour le registre RGPD)

- API Claude (Anthropic) : résumés de partie anonymes, si `ANTHROPIC_API_KEY` est défini.
- Postgres de l'équipe (pas encore utilisé).
