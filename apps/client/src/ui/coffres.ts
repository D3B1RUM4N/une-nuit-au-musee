// Illustrations des trois caisses : coffrets dessinés en SVG, sans fichier externe.
// Plus la caisse est chère, plus le coffret est précieux (bronze, argent, or et gemmes).
import type { TypeCaisse } from '@musee/shared';

interface Teintes { corps: string; ombre: string; bande: string; reflet: string; serrure: string }

const TEINTES: Record<TypeCaisse, Teintes> = {
  bronze: { corps: '#6b3f1f', ombre: '#40230f', bande: '#b8753a', reflet: '#e7ab73', serrure: '#d08a4c' },
  argent: { corps: '#3b4250', ombre: '#232831', bande: '#c4ccd8', reflet: '#ffffff', serrure: '#e3e8ef' },
  or: { corps: '#5a1522', ombre: '#320a12', bande: '#d9a932', reflet: '#fff1c6', serrure: '#f3d27a' },
};

/** Coffret vu de trois quarts ; `n` sert à donner des identifiants uniques aux dégradés. */
export function coffre(type: TypeCaisse): string {
  const t = TEINTES[type];
  const id = `cf-${type}`;
  const gemmes = type === 'or'
    ? `<circle cx="60" cy="34" r="4" fill="#3f6fb5" stroke="${t.reflet}" stroke-width="1"/><circle cx="40" cy="38" r="3" fill="#9e1f2d" stroke="${t.reflet}" stroke-width="1"/><circle cx="80" cy="38" r="3" fill="#1c7a4c" stroke="${t.reflet}" stroke-width="1"/>`
    : '';
  const etoiles = type === 'or'
    ? '<path class="scintille" d="M100 12 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff6d8"/><path class="scintille s2" d="M18 22 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" fill="#fff6d8"/>'
    : type === 'argent' ? '<path class="scintille" d="M100 16 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" fill="#ffffff"/>' : '';
  return `<svg viewBox="0 0 120 100" class="coffre coffre-${type}" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.corps}"/><stop offset="1" stop-color="${t.ombre}"/></linearGradient>
      <linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.bande}"/><stop offset=".5" stop-color="${t.reflet}"/><stop offset="1" stop-color="${t.bande}"/></linearGradient>
    </defs>
    <ellipse cx="60" cy="92" rx="46" ry="5" fill="#000" opacity=".45"/>
    <path d="M16 44 Q16 18 60 16 Q104 18 104 44 Z" fill="url(#${id}-c)" stroke="${t.bande}" stroke-width="2"/>
    <rect x="14" y="44" width="92" height="44" rx="4" fill="url(#${id}-c)" stroke="${t.bande}" stroke-width="2"/>
    <rect x="14" y="41" width="92" height="7" fill="url(#${id}-b)"/>
    <rect x="30" y="17" width="9" height="71" fill="url(#${id}-b)" opacity=".9"/>
    <rect x="81" y="17" width="9" height="71" fill="url(#${id}-b)" opacity=".9"/>
    <rect x="51" y="40" width="18" height="22" rx="3" fill="${t.serrure}" stroke="${t.ombre}" stroke-width="1.5"/>
    <circle cx="60" cy="49" r="3" fill="${t.ombre}"/><rect x="59" y="50" width="2" height="7" fill="${t.ombre}"/>
    ${gemmes}${etoiles}
  </svg>`;
}
