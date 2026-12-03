/** Appel minimal à l'API Messages de Claude, avec délai et plafond global d'appels. */
export interface OptionsAppel {
  systeme: string;
  message: string;
  modele: string;
  maxTokens: number;
  delaiMs: number;
}

export class ClientClaude {
  private fenetre = { debut: Date.now(), appels: 0 };
  constructor(private readonly cle: string | undefined, private readonly plafondParMinute: number) {}

  get actif(): boolean {
    return Boolean(this.cle);
  }

  private budgetDisponible(): boolean {
    if (Date.now() - this.fenetre.debut > 60_000) this.fenetre = { debut: Date.now(), appels: 0 };
    if (this.fenetre.appels >= this.plafondParMinute) return false;
    this.fenetre.appels++;
    return true;
  }

  /** Renvoie le texte, ou null (pas de clé, plafond atteint, délai dépassé, erreur). */
  async appeler(o: OptionsAppel): Promise<string | null> {
    if (!this.cle || !this.budgetDisponible()) return null;
    const controleur = new AbortController();
    const minuterie = setTimeout(() => controleur.abort(), o.delaiMs);
    try {
      const rep = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controleur.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': this.cle, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: o.modele,
          max_tokens: o.maxTokens,
          system: [{ type: 'text', text: o.systeme, cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: o.message }],
        }),
      });
      if (!rep.ok) return null;
      const json = (await rep.json()) as { content?: { type: string; text?: string }[] };
      return json.content?.find((c) => c.type === 'text')?.text?.trim() || null;
    } catch {
      return null;
    } finally {
      clearTimeout(minuterie);
    }
  }
}
