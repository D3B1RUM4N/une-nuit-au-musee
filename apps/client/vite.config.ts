import { fileURLToPath } from 'node:url';
import { defineConfig, type ProxyOptions } from 'vite';

const page = (nom: string) => fileURLToPath(new URL(nom, import.meta.url));
const serveur: ProxyOptions = { target: 'http://localhost:3000' };

export default defineConfig({
  build: {
    rolldownOptions: {
      input: [page('index.html'), page('casse-briques.html'), page('mentions-legales.html')],
      // Three.js à part : il reste en cache quand seul le code du jeu change.
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules.*three/ }] } },
    },
    chunkSizeWarningLimit: 600,
  },
  server: {
    proxy: {
      '^/(nouvelle|souvenirs|verite|mcp)(\\?.*)?$': serveur,
      '^/(p|images)/': serveur,
      // Le navigateur reçoit la page, les autres le tir en un coup du serveur.
      '^/casse-briques(\\?.*)?$': {
        ...serveur,
        bypass: (req) => (req.headers.accept?.includes('text/html') ? '/casse-briques.html' : undefined),
      },
    },
  },
});
