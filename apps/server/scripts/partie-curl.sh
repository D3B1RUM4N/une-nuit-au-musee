#!/usr/bin/env sh
# Joue une petite partie complète avec curl, pour vérifier la version terminal.
# Usage : scripts/partie-curl.sh [URL]   (par défaut http://localhost:3000)
set -e
B=${1:-http://localhost:3000}
ID=$(curl -sf "$B/nouvelle?format=json" | sed -E 's/.*"id":"([a-f0-9]+)".*/\1/')
echo "Partie $ID"
curl -sf "$B/p/$ID/caisse/bronze"
curl -sf "$B/p/$ID/jouer/roulette?mise=50&pari=plein&numeros=17"
curl -sf "$B/p/$ID/jouer/machine?mise=20"
curl -sf "$B/p/$ID/jouer/roue?mise=20"
curl -sf "$B/p/$ID/jouer/grattage?mise=20"
curl -sf "$B/p/$ID"
curl -sf "$B/p/$ID/arreter"
echo "OK : partie curl complète."
