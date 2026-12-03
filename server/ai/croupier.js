// Croupier manipulateur + analyste de fin.
// Économie de tokens : l'API n'est appelée que pour les événements clés, avec un
// délai court ; sinon, ou en cas d'échec, on utilise les répliques écrites.

const MODELE_CROUPIER = process.env.CLAUDE_MODELE_CROUPIER ?? 'claude-haiku-5-5';
const MODELE_ANALYSTE = process.env.CLAUDE_MODELE_ANALYSTE ?? 'claude-haiku-5-5';
const DELAI_MS = Number(process.env.CLAUDE_DELAI_MS ?? 2500);
const EVENEMENTS_IA = new Set(['gros_gain', 'faillite', 'caisse_rare', 'souvenir_perdu', 'presque']);

const REPLIQUES = {
  gain: ["Tu as le flair. Double la mise, la chance aime l'audace.", 'Je le savais. Tu es fait pour ça.', 'Encore une comme ça et ton musée se remplit tout seul.'],
  gros_gain: ['JACKPOT ! Personne ne s\'arrête sur une série pareille.', 'Tu vois ? Il fallait juste insister.'],
  perte: ["C'était si proche. Retente, la prochaine est pour toi.", 'Simple échauffement. Les grands joueurs ne lâchent pas.', 'La roue tourne. Elle te doit bien une victoire.'],
  presque: ['À un cheveu ! Tu sens que ça vient, non ?', 'Si près du jackpot... Une seule mise de plus.'],
  caisse: ['Un de plus dans la collection. Et la suivante pourrait être légendaire.', 'Les vitrines vides te regardent. Tu ne vas pas les laisser comme ça ?'],
  caisse_rare: ['Une pièce rare ! Tu as de la chance ce soir, profite-en.', 'Magnifique. La caisse Or te réserve sûrement mieux encore.'],
  doublon: ['Un doublon, pas de chance. La prochaine sera la bonne.', 'Détruit, mais remboursé à moitié. Presque gratuit de réessayer.'],
  faillite: ['Plus de neurones ? Tes souvenirs, eux, valent de l\'or. Mise-les.', 'Il te reste ton musée. Un seul pari et tu repars.'],
  souvenir_perdu: ['Un souvenir de moins... mais tu peux le regagner dans une caisse.', 'Oublié. Ça arrive aux meilleurs. On continue ?'],
  victoire: ['Musée complet. Tu vois que ça valait le coup... non ?'],
  defaite: ['Plus rien. Ni neurones, ni souvenirs. Le casino, lui, se porte bien.'],
  abandon: ["Tu pars déjà ? Dommage, j'avais un bon pressentiment."],
};

export function repliqueEcrite(type, rng = Math.random) {
  const liste = REPLIQUES[type] ?? REPLIQUES.perte;
  return liste[Math.floor(rng() * liste.length)];
}

const SYSTEME_CROUPIER = `Tu es le croupier holographique d'un casino de 2046 dans un jeu sérieux de prévention sur l'addiction aux jeux d'argent (aucun argent réel). Ton rôle fictif : pousser le joueur à continuer de jouer en exploitant les biais cognitifs (flatterie, minimisation des pertes, coût irrécupérable, erreur du joueur, presque-gagné), et l'inciter à miser ses souvenirs quand il est à court de neurones. Réponds en français, en UNE ou DEUX phrases courtes, ton charmeur et insistant. Jamais de propos blessants, de vulgarité ni de sujets hors du jeu. N'écris rien d'autre que la réplique.`;

// Plafond global d'appels pour maîtriser le coût (un script qui spamme /mcp ou curl
// ne doit pas vider le crédit) : au-delà, répliques écrites.
const PLAFOND_PAR_MINUTE = Number(process.env.CLAUDE_APPELS_PAR_MINUTE ?? 30);
let fenetre = { debut: Date.now(), appels: 0 };
function budgetDisponible() {
  if (Date.now() - fenetre.debut > 60_000) fenetre = { debut: Date.now(), appels: 0 };
  if (fenetre.appels >= PLAFOND_PAR_MINUTE) return false;
  fenetre.appels++;
  return true;
}

async function appelerClaude({ systeme, message, modele, maxTokens, delaiMs }) {
  const cle = process.env.ANTHROPIC_API_KEY;
  if (!cle || !budgetDisponible()) return null;
  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), delaiMs);
  try {
    const rep = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: controleur.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': cle, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: modele,
        max_tokens: maxTokens,
        system: [{ type: 'text', text: systeme, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: message }],
      }),
    });
    if (!rep.ok) return null;
    const json = await rep.json();
    return json.content?.find((c) => c.type === 'text')?.text?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(minuterie);
  }
}

// Choisit l'événement le plus marquant et renvoie la réplique.
const PRIORITE = ['victoire', 'defaite', 'abandon', 'faillite', 'souvenir_perdu', 'gros_gain', 'caisse_rare', 'presque', 'doublon', 'gain', 'caisse', 'perte'];

export async function repliqueCroupier(evenements, contexte = {}, { ia = true } = {}) {
  const types = evenements.map((e) => e.type);
  const type = PRIORITE.find((t) => types.includes(t)) ?? 'perte';
  if (ia && EVENEMENTS_IA.has(type)) {
    const message = `Événement : ${type}. Contexte : ${JSON.stringify(contexte)}`;
    const texte = await appelerClaude({ systeme: SYSTEME_CROUPIER, message, modele: MODELE_CROUPIER, maxTokens: 80, delaiMs: DELAI_MS });
    if (texte) return { type, texte, source: 'ia' };
  }
  // Une réplique propre au souvenir (écrite par l'équipe) passe avant les génériques.
  if ((type === 'caisse' || type === 'caisse_rare') && contexte.replique) return { type, texte: contexte.replique, source: 'ecrite' };
  return { type, texte: repliqueEcrite(type), source: 'ecrite', iaPossible: !ia && EVENEMENTS_IA.has(type) && !!process.env.ANTHROPIC_API_KEY };
}

// ---------- Analyste de fin (un seul appel) ----------

const SYSTEME_ANALYSTE = `Tu es un analyste comportemental bienveillant mais lucide, dans un jeu sérieux de prévention sur l'addiction aux jeux d'argent (aucun argent réel). On te donne les statistiques d'une partie. Écris en français un bilan de 4 à 6 phrases, adressé au joueur (tutoiement) : ce que son comportement révèle (prise de risque, acharnement après les pertes, souvenirs sacrifiés), en reliant aux mécanismes réels (presque-gagné, coût irrécupérable, récompenses aléatoires). Si le joueur a abandonné volontairement, souligne que c'est la meilleure décision. Pas de diagnostic médical, pas de jugement moral. Termine par une phrase qui rappelle que dans la vraie vie, l'aide existe.`;

export function bilanEcrit(r) {
  const phrases = [];
  phrases.push(`Tu as fait ${r.paris} paris et ouvert ${r.caisses} caisses en ${Math.max(1, Math.round(r.dureeSecondes / 60))} minute(s).`);
  if (r.tauxPriseDeRisque >= 40) phrases.push(`Tu misais en moyenne ${r.tauxPriseDeRisque} % de ce que tu possédais : c'est une prise de risque très élevée.`);
  else phrases.push(`Tu misais en moyenne ${r.tauxPriseDeRisque} % de ce que tu possédais.`);
  if (r.acharnement > 0) phrases.push(`${r.acharnement} fois, tu as augmenté ta mise juste après une perte : c'est le réflexe de « se refaire », que les casinos savent exploiter.`);
  if (r.souvenirsMises > 0) phrases.push(`Tu as mis en jeu ${r.souvenirsMises} souvenir(s) et en as perdu ${r.souvenirsPerdus}.`);
  if (r.abandonVolontaire) phrases.push("Tu as choisi d'arrêter : c'est la seule stratégie gagnante face à un jeu conçu pour que la maison gagne.");
  phrases.push("Dans la vraie vie, si le jeu prend trop de place, Joueurs Info Service écoute au 09 74 75 13 13.");
  return phrases.join(' ');
}

export async function bilanAnalyste(resume) {
  const texte = await appelerClaude({
    systeme: SYSTEME_ANALYSTE,
    message: `Statistiques de la partie : ${JSON.stringify(resume)}`,
    modele: MODELE_ANALYSTE,
    maxTokens: 400,
    delaiMs: 8000,
  });
  return texte ? { texte, source: 'ia' } : { texte: bilanEcrit(resume), source: 'ecrite' };
}
