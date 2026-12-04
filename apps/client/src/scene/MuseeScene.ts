// Hall circulaire du casino-musée : podium des caisses au centre, jeux en taille réelle
// tout autour, mur courbe des 40 souvenirs au fond. La caméra voyage d'un lieu à l'autre.
// Ne connaît ni l'API ni l'interface : elle émet des actions et expose des effets.
import * as THREE from 'three';
import type { EntreeClassement, NomJeu, Souvenir } from '@musee/shared';
import { RARETE_COULEUR, etat } from '../etat.ts';
import { IMPACT_RETENUE } from '../ui/retenue.ts';
import { construireCroupier, tendreBras } from './Croupier.ts';
import { Lumieres } from './Lumieres.ts';
import { aUnObjet3D, objet3D } from './Objets3D.ts';

export type ActionScene =
  | { type: 'jeu'; jeu: NomJeu }
  | { type: 'caisses' }
  | { type: 'souvenir'; id: string }
  | { type: 'croupier' }
  | { type: 'arcade' }
  | { type: 'classement' };

/** Points de vue de la caméra. */
export type Lieu = 'hall' | 'caisses' | 'musee' | 'classement' | NomJeu;

interface Tableau { objet?: THREE.Group; lueur: THREE.Sprite; aura: THREE.Sprite; groupe: THREE.Group; cadre: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>; toile: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; s: Souvenir; obtenu: boolean }
interface Gerbe { points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; vit: THREE.Vector3[]; vie: number; gravite: number }
interface Vue { pos: THREE.Vector3; cible: THREE.Vector3 }
interface Trajet { de: Vue; vers: Vue; t0: number; duree: number; fin: () => void }
interface Poste { pos: THREE.Vector3; regard: THREE.Vector3 }
interface Marche { de: THREE.Vector3; vers: Poste; t0: number; duree: number }

/** Segments de la roue, identiques à ceux du serveur (RoueDeLaFortune). */
const SEGMENTS_ROUE = [0, 5, 0, 1.5, 0, 0.5, 2, 0, 1.5, 0, 3, 0, 0.5, 0, 2, 1.5, 0, 0, 0, 0];
/** Ordre des cases d'une roulette européenne. */
const CYLINDRE = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
/** Symboles des rouleaux, dans l'ordre de la bande peinte. */
const SYMBOLES: Record<string, string> = { '7': '7', CERISE: '🍒', CLOCHE: '🔔', ETOILE: '⭐', NEURONE: '🧠' };
const BANDE = Object.keys(SYMBOLES);

const RAYON_SALLE = 15;
const RAYON_MUR = 14.4;
const RAYON_JEUX = 9.5;
/** Les jeux sont agrandis d'un tiers : bien visibles depuis le hall. */
const ECHELLE_JEUX = 1.3;
/** Angle de chaque lieu autour du centre (0 = fond de la salle, positif = à droite). */
const ANGLES: Record<NomJeu | 'arcade' | 'classement', number> = { classement: -130, roulette: -80, roue: -30, machine: 30, grattage: 80, arcade: 130 };

const OR = 0xc9a24b;
const IVOIRE = 0xf4eee0;
const SERIF = '"Didot", "Bodoni 72", "DejaVu Serif", Georgia, serif';
const surCercle = (angle: number, rayon: number, y = 0) => {
  const a = THREE.MathUtils.degToRad(angle);
  return new THREE.Vector3(Math.sin(a) * rayon, y, -Math.cos(a) * rayon);
};
/** Point vers lequel la stèle du Hall of Fame est tournée (près de la caméra du hall). */
const REGARD_STELE = new THREE.Vector3(1, 0, 14);
/** Poste du croupier près du comptoir, tourné vers l'entrée du hall. */
const POSTE_CROUPIER: Poste = { pos: new THREE.Vector3(2.5, 0, 1.4), regard: new THREE.Vector3(0, 0, 12) };
/** Allée entre le comptoir et les socles des jeux, où marche le croupier. */
const RAYON_ALLEE = 3.6;
const VITESSE_CROUPIER = 3;
/** Place du croupier à chaque jeu : [vers l'arrière, vers la gauche vu du joueur (négatif : à droite), hauteur (0,22 = sur le socle)]. */
const POSTES_CROUPIER: Record<NomJeu, [number, number, number]> = { roulette: [2.2, 0, 0], roue: [0, -1.6, 0.22], machine: [0.3, 1.1, 0.22], grattage: [0.7, 1.45, 0.22] };
/** Écart d'angle autour du centre pour aller de a à b, par le plus court chemin. */
const angleEntre = (a: THREE.Vector3, b: THREE.Vector3) => ((Math.atan2(b.x, -b.z) - Math.atan2(a.x, -a.z) + 3 * Math.PI) % (Math.PI * 2)) - Math.PI;
/** Saut sur le joueur : il s'accroupit, bondit, finit trop près puis recule d'un pas (distances à la caméra). */
const ELAN_SAUT = 200;
const TROP_PRES = 1.1;
const FACE_A_FACE = 1.6;
/** Hauteur de ses yeux (modèle de 1,8 m agrandi 1,5 fois), plus un peu : ils passent sous la bulle de la réplique. */
const YEUX_CROUPIER = 2.9;
/** Durée du tremblement de la caméra quand il attrape le joueur (ms). */
const TREMBLEMENT = 500;

const adoucir = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const metal = (couleur = OR) => new THREE.MeshStandardMaterial({ color: couleur, metalness: 0.6, roughness: 0.28, emissive: couleur, emissiveIntensity: 0.12 });
const mat = (color: number, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.1 });

/** Texture dessinée sur un canevas : aucun fichier image à charger. */
function peinture(largeur: number, hauteur: number, dessiner: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = largeur;
  c.height = hauteur;
  dessiner(c.getContext('2d')!);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Enseigne : plaque sombre à liseré doré, avec un sous-titre éventuel. */
function etiquette(texte: string, taille = 1, sousTitre = ''): THREE.Sprite {
  const largeur = 1024;
  const hauteur = sousTitre ? 200 : 128;
  const map = peinture(largeur, hauteur, (g) => {
    g.font = `bold 60px ${SERIF}`;
    const l = Math.min(largeur - 12, Math.max(g.measureText(texte).width, sousTitre ? 420 : 0) + 90);
    const x = largeur / 2 - l / 2;
    g.fillStyle = '#14100ef0';
    g.beginPath();
    g.roundRect(x, 12, l, hauteur - 24, 18);
    g.fill();
    g.strokeStyle = '#c9a24b';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#ecd9a0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texte, largeur / 2, sousTitre ? 76 : 66, l - 40);
    if (sousTitre) {
      g.font = '34px system-ui, sans-serif';
      g.fillStyle = '#b9ae9a';
      g.fillText(sousTitre, largeur / 2, 142, l - 40);
    }
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  s.scale.set((largeur / 128) * taille, (hauteur / 128) * taille, 1);
  return s;
}

/** Disque à secteurs : le secteur i est centré à i pas du haut, dans le sens horaire. */
function disque(secteurs: { couleur: string; texte: string; encre: string }[], rayonTexte = 200): THREE.CanvasTexture {
  return peinture(512, 512, (g) => {
    const pas = (Math.PI * 2) / secteurs.length;
    secteurs.forEach((s, i) => {
      const a0 = i * pas - Math.PI / 2 - pas / 2;
      g.beginPath();
      g.moveTo(256, 256);
      g.arc(256, 256, 244, a0, a0 + pas);
      g.closePath();
      g.fillStyle = s.couleur;
      g.fill();
      g.strokeStyle = '#c9a24b';
      g.lineWidth = 2;
      g.stroke();
      g.save();
      g.translate(256, 256);
      g.rotate(i * pas);
      g.fillStyle = s.encre;
      g.font = `bold ${secteurs.length > 25 ? 22 : 30}px ${SERIF}`;
      g.textAlign = 'center';
      g.fillText(s.texte, 0, -rayonTexte);
      g.restore();
    });
    for (const rayon of [244, 150]) {
      g.beginPath();
      g.arc(256, 256, rayon, 0, Math.PI * 2);
      g.strokeStyle = '#c9a24b';
      g.lineWidth = 10;
      g.stroke();
    }
    const centre = g.createRadialGradient(256, 256, 10, 256, 256, 150);
    centre.addColorStop(0, '#f2d98f');
    centre.addColorStop(0.5, '#8d6f34');
    centre.addColorStop(1, '#3a2415');
    g.beginPath();
    g.arc(256, 256, 145, 0, Math.PI * 2);
    g.fillStyle = centre;
    g.fill();
  });
}

/** Lueur ronde, teintée par le matériau qui l'utilise. */
function halo(): THREE.CanvasTexture {
  return peinture(128, 128, (g) => {
    const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, '#ffffffcc');
    d.addColorStop(0.45, '#ffffff44');
    d.addColorStop(1, '#ffffff00');
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 128);
  });
}

/** Symboles des rouleaux dessinés à la main (rendu identique sur tous les systèmes, sans emoji). */
function dessinerSymbole(c: CanvasRenderingContext2D, cle: string, cx: number, cy: number): void {
  c.save();
  c.translate(cx, cy);
  c.shadowColor = '#0006';
  c.shadowBlur = 6;
  c.shadowOffsetY = 3;
  if (cle === '7') {
    c.font = `900 108px ${SERIF}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const d = c.createLinearGradient(0, -50, 0, 50);
    d.addColorStop(0, '#ff4a4a');
    d.addColorStop(1, '#8e0f1c');
    c.lineWidth = 9;
    c.strokeStyle = '#e8bc4a';
    c.strokeText('7', 0, 6);
    c.fillStyle = d;
    c.fillText('7', 0, 6);
  } else if (cle === 'CERISE') {
    c.strokeStyle = '#2f7a2a';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-18, 14); c.quadraticCurveTo(-10, -20, 8, -40);
    c.moveTo(20, 18); c.quadraticCurveTo(16, -16, 8, -40);
    c.stroke();
    c.fillStyle = '#3f9a36';
    c.beginPath(); c.ellipse(22, -38, 16, 7, -0.4, 0, Math.PI * 2); c.fill();
    for (const [x, y] of [[-18, 24], [20, 28]] as const) {
      const d = c.createRadialGradient(x - 7, y - 7, 2, x, y, 22);
      d.addColorStop(0, '#ff9a9a');
      d.addColorStop(0.35, '#e0182e');
      d.addColorStop(1, '#6e0614');
      c.fillStyle = d;
      c.beginPath(); c.arc(x, y, 21, 0, Math.PI * 2); c.fill();
    }
  } else if (cle === 'CLOCHE') {
    const d = c.createLinearGradient(-40, 0, 40, 0);
    d.addColorStop(0, '#9b6f1c');
    d.addColorStop(0.45, '#ffe58a');
    d.addColorStop(1, '#a87a22');
    c.fillStyle = d;
    c.beginPath();
    c.moveTo(0, -46);
    c.bezierCurveTo(-26, -46, -30, -14, -32, 10);
    c.quadraticCurveTo(-36, 26, -46, 32);
    c.lineTo(46, 32);
    c.quadraticCurveTo(36, 26, 32, 10);
    c.bezierCurveTo(30, -14, 26, -46, 0, -46);
    c.fill();
    c.fillStyle = '#7a5410';
    c.beginPath(); c.arc(0, 40, 10, 0, Math.PI * 2); c.fill();
    c.fillRect(-5, -54, 10, 10);
  } else if (cle === 'ETOILE') {
    const d = c.createRadialGradient(-8, -10, 4, 0, 0, 52);
    d.addColorStop(0, '#fff6b0');
    d.addColorStop(0.5, '#ffc928');
    d.addColorStop(1, '#d9850f');
    c.fillStyle = d;
    c.strokeStyle = '#a5600a';
    c.lineWidth = 4;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 22 : 50;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
  } else {
    // Neurone : cerveau rose, deux hémisphères et des circonvolutions.
    const d = c.createRadialGradient(-10, -12, 4, 0, 0, 50);
    d.addColorStop(0, '#ffd3e4');
    d.addColorStop(1, '#d6588e');
    c.fillStyle = d;
    for (const [x, y, r] of [[-20, -10, 24], [20, -10, 24], [-26, 12, 20], [26, 12, 20], [-8, 18, 20], [8, 18, 20], [0, -22, 20]] as const) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    c.shadowColor = 'transparent';
    c.strokeStyle = '#9c2f5e';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(0, -38); c.bezierCurveTo(-6, -18, 6, 0, 0, 34);
    c.moveTo(-34, -6); c.bezierCurveTo(-24, -16, -14, 0, -22, 12);
    c.moveTo(34, -6); c.bezierCurveTo(24, -16, 14, 0, 22, 12);
    c.moveTo(-16, -28); c.quadraticCurveTo(-8, -18, -18, -8);
    c.moveTo(16, -28); c.quadraticCurveTo(8, -18, 18, -8);
    c.stroke();
  }
  c.restore();
}

/** Couronne de rayons derrière les tableaux épiques et légendaires (elle tourne lentement). */
function rayons(): THREE.CanvasTexture {
  return peinture(256, 256, (g) => {
    g.translate(128, 128);
    for (let i = 0; i < 16; i++) {
      g.rotate((Math.PI * 2) / 16);
      const d = g.createLinearGradient(0, 0, 0, -128);
      d.addColorStop(0, '#ffffffaa');
      d.addColorStop(1, '#ffffff00');
      g.fillStyle = d;
      g.beginPath();
      g.moveTo(-5, 0);
      g.lineTo(-14, -128);
      g.lineTo(14, -128);
      g.lineTo(5, 0);
      g.fill();
    }
    const c = g.createRadialGradient(0, 0, 0, 0, 0, 128);
    c.addColorStop(0, '#00000000');
    c.addColorStop(0.3, '#00000000');
    c.addColorStop(1, '#000000ff');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = c;
    g.fillRect(-128, -128, 256, 256);
  });
}

/** Intensité de l'aura selon la rareté : pulsation, rayons, paillettes. */
const AURA = {
  commun: { pulse: 0, rayons: 0, paillettes: 0 },
  rare: { pulse: 0.25, rayons: 0, paillettes: 0 },
  epique: { pulse: 0.4, rayons: 0.45, paillettes: 0 },
  legendaire: { pulse: 0.6, rayons: 0.9, paillettes: 1 },
} as const;

/** Animation sur une durée, raccourcie en mode calme. */
function animer(duree: number, image: (t: number) => void): Promise<void> {
  const total = etat.calme ? Math.min(duree, 150) : duree;
  const t0 = performance.now();
  return new Promise((ok) => {
    const pas = () => {
      const t = Math.min(1, (performance.now() - t0) / total);
      image(t);
      if (t < 1) requestAnimationFrame(pas);
      else ok();
    };
    pas();
  });
}

export class MuseeScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  private readonly lumieres: THREE.PointLight[] = [];
  private readonly decor = new Lumieres(this.scene);
  private readonly cliquables: THREE.Object3D[] = [];
  private readonly tableaux = new Map<string, Tableau>();
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly gerbes: Gerbe[] = [];
  private readonly stations = new Map<NomJeu, THREE.Group>();
  private readonly vues = new Map<Lieu, Vue>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly horloge = new THREE.Timer();
  private readonly hologramme = new THREE.Group();
  /** Enseignes des jeux : utiles vues de loin, gênantes en gros plan. */
  private readonly enseignes: THREE.Sprite[] = [];
  private readonly groupesJeux: THREE.Group[] = [];
  private readonly halo = halo();
  private readonly rayons = rayons();
  /** Tableau mis en avant après un clic : identifiant et instant du clic. */
  private enAvant: { id: string; t0: number } | null = null;
  private prochainesPaillettes = 0;
  private vue: Vue;
  private trajet: Trajet | null = null;
  private parallaxe = 0;
  private marche: Marche | null = null;
  private destinationCroupier = POSTE_CROUPIER;
  /** Saut du croupier sur le joueur en cours (retenue) : point de départ et début. */
  private saut: { de: THREE.Vector3; t0: number } | null = null;
  /** Poste du croupier à chaque jeu, rempli avec les vues (l'arcade n'a pas de vue : il se tient à côté). */
  private readonly postesCroupier = {
    arcade: { pos: surCercle(ANGLES.arcade - 12, RAYON_JEUX - 3), regard: POSTE_CROUPIER.regard },
  } as Record<NomJeu | 'arcade', Poste>;
  private aspect = 1;
  lieu: Lieu = 'hall';

  readonly roue: THREE.Mesh;
  private readonly roulette: { plateau: THREE.Mesh; bille: THREE.Mesh; cuvette: THREE.Group };
  private readonly rouleaux: THREE.CanvasTexture[] = [];
  /** Ampoules de la machine à sous (guirlande) et son bouton SPIN. */
  private readonly ampoules: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[] = [];
  private boutonSpin!: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private afficheurMachine!: THREE.CanvasTexture;
  private lumiereMachine!: THREE.PointLight;
  /** Attente : guirlande qui appelle ; tourne : elle s'emballe ; gain : tout clignote. */
  private machineEtat: { mode: 'attente' | 'tourne' | 'gain'; jusqua: number } = { mode: 'attente', jusqua: 0 };
  private readonly levier: THREE.Group;
  private readonly ticket: (cases: readonly string[]) => void;
  private readonly tableauHonneur: (liste: readonly EntreeClassement[], monNom: string | null) => void;
  private readonly caisse: THREE.Mesh;
  private readonly croupier: THREE.Group;
  readonly positionComptoir = new THREE.Vector3(0, 1.9, 0);

  constructor(private readonly canvas: HTMLCanvasElement, private readonly surAction: (a: ActionScene) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.background = new THREE.Color(0x0a0807);
    this.scene.fog = new THREE.Fog(0x0a0807, 24, 50);
    this.eclairer();
    this.construireSalle();
    this.caisse = this.construirePodium();
    this.croupier = this.construireCroupier();
    this.roulette = this.construireRoulette();
    this.roue = this.construireRoue();
    this.levier = this.construireMachine();
    this.ticket = this.construireGrattage();
    this.construireArcade();
    this.tableauHonneur = this.construireHallOfFame();
    this.illuminer();
    this.definirVues();
    this.vue = this.copie(this.vues.get('hall')!);
    this.ecouter();
    this.redimensionner();
    addEventListener('resize', () => this.redimensionner());
    this.renderer.setAnimationLoop(() => this.image());
  }

  // ---------- Salle ----------

  private eclairer(): void {
    // Lumière diffuse : ciel chaud / sol sombre, plus douce qu'une ambiante plate.
    const diffuse = new THREE.HemisphereLight(0xfff1dc, 0x3a2416, 1.1);
    this.scene.add(diffuse);
    // Centre atténué, l'essentiel vient d'une couronne près des murs.
    const centre = new THREE.PointLight(0xffd9a0, 22, 30);
    centre.position.set(0, 10, 0);
    centre.userData.base = centre.intensity;
    this.lumieres.push(centre);
    this.scene.add(centre);
    for (let angle = 0; angle < 360; angle += 45) {
      const l = new THREE.PointLight(0xffe6c4, 26, 22, 1.5);
      l.position.copy(surCercle(angle, RAYON_SALLE - 3.5, 7));
      l.userData.base = l.intensity;
      this.lumieres.push(l);
      this.scene.add(l);
    }
  }

  private construireSalle(): void {
    // Sol : marbre sombre, cadran doré façon horloge, devise gravée sur le pourtour.
    const sol = peinture(2048, 2048, (g) => {
      const c = 1024;
      const fond = g.createRadialGradient(c, c, 100, c, c, 1024);
      fond.addColorStop(0, '#2a221b');
      fond.addColorStop(1, '#0f0c0a');
      g.fillStyle = fond;
      g.fillRect(0, 0, 2048, 2048);
      g.strokeStyle = '#c9a24b';
      for (const [r, l, a] of [[170, 8, 0.9], [210, 2, 0.6], [470, 3, 0.7], [500, 10, 0.85], [880, 3, 0.6], [960, 8, 0.8]] as const) {
        g.globalAlpha = a;
        g.lineWidth = l;
        g.beginPath();
        g.arc(c, c, r, 0, Math.PI * 2);
        g.stroke();
      }
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const long = i % 8 === 0;
        g.globalAlpha = long ? 0.8 : 0.35;
        g.lineWidth = long ? 6 : 2;
        g.beginPath();
        g.moveTo(c + Math.cos(a) * (long ? 210 : 500), c + Math.sin(a) * (long ? 210 : 500));
        g.lineTo(c + Math.cos(a) * 880, c + Math.sin(a) * 880);
        g.stroke();
      }
      g.globalAlpha = 0.75;
      g.fillStyle = '#c9a24b';
      g.font = `bold 40px ${SERIF}`;
      g.textAlign = 'center';
      const texte = 'UNE NUIT AU MUSÉE · DEUX MILLE QUARANTE-SIX · LA MAISON GAGNE TOUJOURS · ';
      for (let i = 0; i < texte.length; i++) {
        const a = (i / texte.length) * Math.PI * 2;
        g.save();
        g.translate(c + Math.cos(a) * 920, c + Math.sin(a) * 920);
        g.rotate(a + Math.PI / 2);
        g.fillText(texte[i]!, 0, 14);
        g.restore();
      }
      g.globalAlpha = 1;
    });
    sol.anisotropy = 8;
    const plancher = new THREE.Mesh(new THREE.CircleGeometry(RAYON_SALLE, 96), new THREE.MeshStandardMaterial({ map: sol, roughness: 0.35, metalness: 0.35 }));
    plancher.rotation.x = -Math.PI / 2;
    // Mur circulaire en velours, lambris en bas, plafond noir.
    const velours = peinture(1024, 64, (g) => {
      for (let x = 0; x < 1024; x++) {
        g.fillStyle = `hsl(348 55% ${7 + 4 * Math.sin((x / 1024) * Math.PI * 60)}%)`;
        g.fillRect(x, 0, 1, 64);
      }
    });
    velours.wrapS = THREE.RepeatWrapping;
    velours.repeat.x = 3;
    const mur = new THREE.Mesh(new THREE.CylinderGeometry(RAYON_SALLE, RAYON_SALLE, 16, 96, 1, true), new THREE.MeshStandardMaterial({ map: velours, roughness: 1, side: THREE.BackSide }));
    mur.position.y = 8;
    const lambris = new THREE.Mesh(new THREE.CylinderGeometry(RAYON_SALLE - 0.05, RAYON_SALLE - 0.05, 1.6, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x1c100c, roughness: 0.5, side: THREE.BackSide }));
    lambris.position.y = 0.8;
    const plafond = new THREE.Mesh(new THREE.CircleGeometry(RAYON_SALLE, 64), mat(0x080605, 1));
    plafond.rotation.x = Math.PI / 2;
    plafond.position.y = 16;
    this.scene.add(plancher, mur, lambris, plafond);
    // Piliers dorés sur le pourtour, hors du mur des souvenirs.
    for (let angle = 80; angle <= 280; angle += 40) {
      const pilier = new THREE.Mesh(new THREE.BoxGeometry(0.5, 16, 0.5), metal(0x8d6f34));
      pilier.position.copy(surCercle(angle, RAYON_SALLE - 0.4, 8));
      pilier.lookAt(0, 8, 0);
      this.scene.add(pilier);
    }
  }

  private rendreCliquable(objet: THREE.Object3D, action: ActionScene): void {
    objet.traverse((o) => { o.userData.action = action; });
    this.cliquables.push(objet);
  }

  /** Socle rond doré sous chaque jeu, tourné vers le centre. */
  private station(jeu: keyof typeof ANGLES, couleurSocle: number): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(surCercle(ANGLES[jeu], RAYON_JEUX));
    g.scale.setScalar(ECHELLE_JEUX);
    this.groupesJeux.push(g);
    g.lookAt(0, 0, 0);
    const socle = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.22, 64), mat(couleurSocle, 0.4));
    socle.position.y = 0.11;
    const lisere = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.035, 8, 96), metal());
    lisere.rotation.x = Math.PI / 2;
    lisere.position.y = 0.22;
    g.add(socle, lisere);
    this.decor.anneau(0, 0.25, 0, 1.75, 0.02, g);
    this.scene.add(g);
    return g;
  }

  private titre(g: THREE.Group, texte: string, sousTitre: string, hauteur: number): void {
    const e = etiquette(texte, 0.6, sousTitre);
    e.position.set(0, hauteur, 0);
    // L'enseigne déborde sur les jeux voisins : elle ne doit pas capter les clics.
    e.raycast = () => {};
    this.enseignes.push(e);
    g.add(e);
  }

  // ---------- Centre : podium des caisses ----------

  private construirePodium(): THREE.Mesh {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 0.95, 64), mat(0x120d0b, 0.25));
    base.position.y = 0.48;
    const dessus = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 64), mat(0x14523c, 0.9));
    dessus.position.y = 0.98;
    for (const y of [0.05, 0.96]) {
      const anneau = new THREE.Mesh(new THREE.TorusGeometry(y < 0.5 ? 1.85 : 1.53, 0.05, 8, 96), metal());
      anneau.rotation.x = Math.PI / 2;
      anneau.position.y = y;
      g.add(anneau);
    }
    const coffret = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.65), mat(0x5a1522, 0.35));
    for (const x of [-0.27, 0.27]) {
      const ferrure = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.63, 0.68), metal());
      ferrure.position.x = x;
      coffret.add(ferrure);
    }
    coffret.position.y = 1.32;
    for (const [angle, hauteur, couleur] of [[30, 7, 0x9e1f2d], [80, 4, 0x1c3f7a], [150, 6, 0x16110f], [210, 5, 0x1c7a4c], [300, 8, 0x9e1f2d]] as const) {
      const p = surCercle(angle, 1.05);
      for (let i = 0; i < hauteur; i++) {
        const jeton = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24), mat(i % 3 === 2 ? IVOIRE : couleur, 0.4));
        jeton.position.set(p.x, 1.03 + i * 0.045, p.z);
        g.add(jeton);
      }
    }
    g.add(base, dessus, coffret);
    this.decor.anneau(0, 0.98, 0, 1.56, 0.02, g);
    // Hologramme : anneaux dorés qui gravitent autour de « 2046 » (placé au-dessus du mur).
    for (const [rayon, inclinaison] of [[1.0, 0.3], [1.15, -0.5], [1.3, 1.1]] as const) {
      const a = new THREE.Mesh(new THREE.TorusGeometry(rayon, 0.018, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      a.rotation.set(inclinaison, inclinaison * 0.7, 0);
      a.raycast = () => {};
      this.hologramme.add(a);
    }
    const annee = new THREE.Sprite(new THREE.SpriteMaterial({
      map: peinture(512, 160, (c) => {
        c.font = `bold 120px ${SERIF}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.shadowColor = '#ffc457';
        c.shadowBlur = 24;
        c.fillStyle = '#fff1c6';
        c.fillText('2046', 256, 86);
      }),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    annee.scale.set(1.6, 0.5, 1);
    annee.raycast = () => {};
    this.hologramme.add(annee);
    // Au-dessus du mur des souvenirs, face au hall.
    this.hologramme.position.copy(surCercle(0, 13, 11.1));
    this.hologramme.scale.setScalar(1.25);
    this.scene.add(this.hologramme);
    const e = etiquette('Comptoir des caisses', 0.36, 'Bronze · Argent · Or');
    e.position.set(0, 2.15, 1.3);
    this.enseignes.push(e);
    g.add(e);
    this.scene.add(g);
    this.rendreCliquable(g, { type: 'caisses' });
    return coffret;
  }

  private construireCroupier() {
    const croupier = construireCroupier();
    croupier.position.copy(POSTE_CROUPIER.pos);
    croupier.lookAt(POSTE_CROUPIER.regard);
    this.scene.add(croupier);
    this.rendreCliquable(croupier, { type: 'croupier' });
    return croupier;
  }

  /** Envoie le croupier à un poste (instantané en mode calme). */
  private deplacerCroupier(vers: Poste): void {
    if (vers === this.destinationCroupier) return;
    this.destinationCroupier = vers;
    if (etat.calme) {
      this.marche = null;
      this.croupier.position.copy(vers.pos);
      this.croupier.lookAt(vers.regard.clone().setY(vers.pos.y));
      return;
    }
    const de = this.croupier.position.clone();
    const ecart = Math.abs(angleEntre(de, vers.pos));
    const longueur = Math.abs(Math.hypot(de.x, de.z) - RAYON_ALLEE) + ecart * RAYON_ALLEE + Math.abs(RAYON_ALLEE - Math.hypot(vers.pos.x, vers.pos.z));
    this.marche = { de, vers, t0: performance.now(), duree: Math.min(3000, Math.max(600, (longueur / VITESSE_CROUPIER) * 1000)) };
  }

  /** Le croupier saute sur le joueur, bras tendus, et reste face à lui (sans élan en mode calme). */
  sauterSurJoueur(): void {
    this.marche = null;
    this.saut = { de: this.croupier.position.clone(), t0: performance.now() };
  }

  /** Après la retenue, le croupier retourne à son poste. */
  rappelerCroupier(): void {
    const c = this.croupier;
    this.saut = null;
    tendreBras(c, 0);
    c.scale.set(1, 1, 1);
    c.position.copy(this.destinationCroupier.pos);
    c.lookAt(this.destinationCroupier.regard.clone().setY(c.position.y));
  }

  /**
   * Accroupi pendant l'élan, puis bond en arc jusque sous le nez du joueur à `IMPACT_RETENUE`, puis recul d'un pas.
   * Quand il attrape le joueur par les épaules, la caméra tremble légèrement une demi-seconde (pas en mode calme).
   */
  private animerSaut(): void {
    const c = this.croupier;
    const ms = etat.calme ? Infinity : performance.now() - this.saut!.t0;
    const elan = THREE.MathUtils.clamp(ms / ELAN_SAUT, 0, 1);
    const vol = THREE.MathUtils.clamp((ms - ELAN_SAUT) / (IMPACT_RETENUE - ELAN_SAUT), 0, 1);
    const recul = adoucir(THREE.MathUtils.clamp((ms - IMPACT_RETENUE) / 300, 0, 1));
    const devant = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const arrivee = this.camera.position.clone()
      .addScaledVector(devant, THREE.MathUtils.lerp(TROP_PRES, FACE_A_FACE, recul))
      .setY(this.camera.position.y - YEUX_CROUPIER);
    c.position.lerpVectors(this.saut!.de, arrivee, vol * vol).y += Math.sin(vol * Math.PI) * 0.8;
    c.scale.set(1, 1 - Math.sin(elan * Math.PI) * 0.15 * (1 - vol), 1);
    c.lookAt(this.camera.position.x, c.position.y, this.camera.position.z);
    // Penché vers le joueur pendant le bond, puis il se redresse un peu en reculant.
    c.rotateX(vol * (0.35 - recul * 0.2));
    tendreBras(c, Math.max(vol, elan * 0.3));
    // La caméra est replacée à chaque image : ce tremblement ne s'accumule pas.
    if (ms >= IMPACT_RETENUE && ms < IMPACT_RETENUE + TREMBLEMENT) {
      this.camera.translateX(Math.sin(ms * 0.09) * 0.012);
      this.camera.translateY(Math.sin(ms * 0.13) * 0.012);
      this.camera.rotateZ(Math.sin(ms * 0.11) * 0.006);
    }
  }

  /**
   * Marche en trois temps pour ne traverser ni le comptoir ni les jeux : il rejoint l'allée,
   * la suit autour du comptoir, puis monte à son poste. Ensuite il se tourne doucement vers le joueur.
   */
  private animerCroupier(dt: number): void {
    const c = this.croupier;
    let regard = this.destinationCroupier.regard;
    if (this.marche) {
      const { de, vers, t0, duree } = this.marche;
      const u = Math.min(1, (performance.now() - t0) / duree);
      const phase = (debut: number, fin: number) => adoucir(THREE.MathUtils.clamp((u - debut) / (fin - debut), 0, 1));
      const a = Math.atan2(de.x, -de.z) + angleEntre(de, vers.pos) * phase(0.2, 0.8);
      const r = u < 0.5 ? THREE.MathUtils.lerp(Math.hypot(de.x, de.z), RAYON_ALLEE, phase(0, 0.25)) : THREE.MathUtils.lerp(RAYON_ALLEE, Math.hypot(vers.pos.x, vers.pos.z), phase(0.75, 1));
      const y = u < 0.5 ? de.y * (1 - phase(0, 0.25)) : vers.pos.y * phase(0.75, 1);
      const avant = c.position.clone().setY(0);
      c.position.set(Math.sin(a) * r, y + Math.abs(Math.sin(u * Math.PI * 10)) * 0.03, -Math.cos(a) * r);
      if (u >= 1) this.marche = null;
      else if (avant.distanceTo(c.position.clone().setY(0)) > 1e-4) regard = c.position.clone().multiplyScalar(2).sub(avant);
    }
    const sol = c.position.clone().setY(0);
    const cible = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(regard.clone().setY(0), sol, c.up));
    c.quaternion.rotateTowards(cible, dt * 5);
  }

  // ---------- Roulette en taille réelle ----------

  private construireRoulette() {
    const g = this.station('roulette', 0x0f2a20);
    const table = new THREE.Group();
    table.position.y = 0.22;
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.82, 1.4), mat(0x2a160f, 0.4));
    caisson.position.y = 0.41;
    const rebord = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.06, 1.46), metal());
    rebord.position.y = 0.82;
    const tapis = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.3), new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: peinture(1024, 580, (c) => {
        c.fillStyle = '#14523c';
        c.fillRect(0, 0, 1024, 580);
        c.strokeStyle = '#ecd9a0';
        c.lineWidth = 3;
        c.textAlign = 'center';
        const x0 = 470, l = 44, h = 120;
        for (let i = 0; i < 36; i++) {
          const n = i + 1;
          const x = x0 + Math.floor(i / 3) * l, y = 60 + (2 - (i % 3)) * h;
          c.fillStyle = ROUGES.has(n) ? '#9e1f2d' : '#16110f';
          c.fillRect(x + 6, y + 30, l - 12, h - 60);
          c.strokeRect(x, y, l, h);
          c.fillStyle = '#f4eee0';
          c.font = `bold 22px ${SERIF}`;
          c.fillText(String(n), x + l / 2, y + h / 2 + 8);
        }
        c.fillStyle = '#1c7a4c';
        c.fillRect(x0 - 50, 60, 50, 3 * h);
        c.strokeRect(x0 - 50, 60, 50, 3 * h);
        c.fillStyle = '#f4eee0';
        c.fillText('0', x0 - 25, 250);
        c.font = `italic 40px ${SERIF}`;
        c.fillStyle = '#ecd9a0';
        c.fillText('Faites vos jeux', 730, 530);
      }),
    }));
    tapis.rotation.x = -Math.PI / 2;
    tapis.position.y = 0.851;
    // Cylindre : cuvette en bois, plateau tournant, tourelle et bille.
    const cuvette = new THREE.Group();
    cuvette.position.set(-0.62, 0.86, 0);
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.6, 0.16, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.3, side: THREE.DoubleSide }));
    bol.position.y = 0.05;
    const bord = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.035, 8, 64), metal());
    bord.rotation.x = Math.PI / 2;
    bord.position.y = 0.13;
    const cases = CYLINDRE.map((n) => ({ couleur: n === 0 ? '#1c7a4c' : ROUGES.has(n) ? '#9e1f2d' : '#16110f', texte: String(n), encre: '#f4eee0' }));
    const plateau = new THREE.Mesh(new THREE.CircleGeometry(0.56, 64), new THREE.MeshStandardMaterial({ map: disque(cases, 214), roughness: 0.4, metalness: 0.2 }));
    plateau.rotation.x = -Math.PI / 2;
    plateau.position.y = 0.02;
    const tourelle = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 16), metal());
    tourelle.position.y = 0.13;
    const bille = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.1 }));
    bille.position.set(0, 0.1, -0.6);
    cuvette.add(bol, bord, plateau, tourelle, bille);
    table.add(caisson, rebord, tapis, cuvette);
    for (const [x, couleur] of [[0.5, 0x9e1f2d], [0.85, 0x16110f]] as const) {
      for (let i = 0; i < 5; i++) {
        const jeton = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 20), mat(i % 2 ? IVOIRE : couleur, 0.4));
        jeton.position.set(x, 0.87 + i * 0.027, 0.42);
        table.add(jeton);
      }
    }
    g.add(table);
    this.titre(g, 'La Roulette', 'Rouge ou noir · gain x2', 2.5);
    this.stations.set('roulette', g);
    this.rendreCliquable(g, { type: 'jeu', jeu: 'roulette' });
    return { plateau, bille, cuvette };
  }

  /**
   * La bille tourne à contresens sur la piste, ralentit, descend en spirale, rebondit
   * sur quelques cases et se pose dans celle du numéro tiré par le serveur. Tout est
   * calculé dans le repère du plateau : à la fin, elle tourne avec lui, sans saut.
   */
  async lancerBille(numero: number): Promise<void> {
    const { plateau, bille, cuvette } = this.roulette;
    cuvette.attach(bille);
    const pas = (Math.PI * 2) / CYLINDRE.length;
    const cible = Math.max(0, CYLINDRE.indexOf(numero)) * pas;
    // Angle de départ de la bille vu depuis le plateau.
    const local = plateau.worldToLocal(bille.getWorldPosition(new THREE.Vector3()));
    const depart = Math.atan2(local.x, local.y);
    // Arrivée à contresens après au moins 5 tours, pile sur la case visée.
    let fin = cible - Math.PI * 2 * 5;
    while (fin > depart - Math.PI * 2 * 5) fin -= Math.PI * 2;
    const plateau0 = plateau.rotation.z;
    const point = new THREE.Vector3();
    const ressort = (u: number, frequence: number) => Math.exp(-5 * u) * Math.sin(u * frequence);
    await animer(5200, (t) => {
      plateau.rotation.z = plateau0 + Math.PI * 2 * 2.5 * (1 - (1 - t) ** 3);
      let angle = depart + (fin - depart) * (1 - (1 - t) ** 4);
      // Descente de la piste vers les cases entre 55 % et 85 % du temps.
      const d = THREE.MathUtils.smoothstep(t, 0.55, 0.85);
      let rayon = 0.6 - 0.16 * d;
      let hauteur = 0.03 + 0.07 * (1 - d);
      // Rebonds sur les séparateurs : de plus en plus petits.
      if (t > 0.72) {
        const u = (t - 0.72) / 0.28;
        hauteur += Math.abs(ressort(u, 26)) * 0.05;
        angle += ressort(u, 17) * pas * 0.9;
        rayon += ressort(u, 21) * 0.025;
      }
      point.set(Math.sin(angle) * rayon, Math.cos(angle) * rayon, hauteur);
      plateau.localToWorld(point);
      cuvette.worldToLocal(point);
      bille.position.copy(point);
    });
    // Posée dans sa case : elle suit désormais le plateau.
    plateau.attach(bille);
  }

  // ---------- Grande roue de la fortune ----------

  private construireRoue(): THREE.Mesh {
    const g = this.station('roue', 0x1d1410);
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.4, 16), metal(0x8d6f34));
    pied.position.y = 0.9;
    const secteurs = SEGMENTS_ROUE.map((m, i) => ({
      couleur: m === 0 ? '#16110f' : m >= 3 ? '#d9a932' : i % 2 ? '#9e1f2d' : '#f4eee0',
      texte: m === 0 ? '✕' : `x${m}`,
      encre: m === 0 ? '#8d8478' : m >= 3 || i % 2 === 0 ? '#16110f' : '#f4eee0',
    }));
    const centre = new THREE.Group();
    centre.position.set(0, 2.55, 0.05);
    const roue = new THREE.Mesh(new THREE.CircleGeometry(1.25, 64), new THREE.MeshStandardMaterial({ map: disque(secteurs), roughness: 0.45, metalness: 0.15 }));
    const jante = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.08, 12, 96), metal());
    const dos = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.12, 64), mat(0x1d1410, 0.4));
    dos.rotation.x = Math.PI / 2;
    dos.position.z = -0.07;
    const moyeu = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), metal());
    moyeu.position.z = 0.04;
    // Clous lumineux entre les secteurs : ils tournent avec la roue.
    for (let i = 0; i < SEGMENTS_ROUE.length; i++) {
      const a = (i / SEGMENTS_ROUE.length) * Math.PI * 2 + Math.PI / SEGMENTS_ROUE.length;
      const clou = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c6 }));
      clou.position.set(Math.sin(a) * 1.18, Math.cos(a) * 1.18, 0.04);
      roue.add(clou);
    }
    roue.add(moyeu);
    const aiguille = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 12), metal(IVOIRE));
    aiguille.position.set(0, 1.42, 0.12);
    aiguille.rotation.z = Math.PI;
    centre.add(dos, roue, jante, aiguille);
    this.decor.anneau(0, 0, 0.05, 1.42, 0.022, centre, true);
    g.add(pied, centre);
    this.titre(g, 'La Roue de la Fortune', 'Jusqu’à x5', 4.15);
    this.stations.set('roue', g);
    this.rendreCliquable(g, { type: 'jeu', jeu: 'roue' });
    return roue;
  }

  // ---------- Machine à sous ----------

  private construireMachine(): THREE.Group {
    const g = this.station('machine', 0x2a0b12);
    // Caisson laqué rouge, flancs chromés, liserés dorés.
    const laque = new THREE.MeshStandardMaterial({ color: 0x8a1022, roughness: 0.22, metalness: 0.35 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.12, metalness: 0.95 });
    const corps = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.85), laque);
    corps.position.y = 1.15;
    for (const x of [-0.6, 0.6]) {
      const flanc = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 0.87), chrome);
      flanc.position.set(x, 1.15, 0);
      g.add(flanc);
    }
    const arche = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.85, 40, 1, false, -Math.PI / 2, Math.PI), laque);
    arche.rotation.x = Math.PI / 2;
    arche.position.y = 2.07;
    const bordArche = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.028, 10, 48, Math.PI), metal());
    bordArche.position.set(0, 2.07, 0.43);
    // Fronton : soleil rouge et or, « MEGA JACKPOT » et trois 7.
    const fronton = new THREE.Mesh(new THREE.CircleGeometry(0.56, 40, 0, Math.PI), new THREE.MeshBasicMaterial({
      map: peinture(512, 256, (c) => {
        const fond = c.createRadialGradient(256, 256, 20, 256, 256, 280);
        fond.addColorStop(0, '#ffe7a0');
        fond.addColorStop(0.35, '#d9302f');
        fond.addColorStop(1, '#4a0610');
        c.fillStyle = fond;
        c.fillRect(0, 0, 512, 256);
        for (let i = 0; i < 24; i++) {
          c.fillStyle = i % 2 ? '#ffd36a33' : '#00000022';
          c.beginPath();
          c.moveTo(256, 256);
          c.arc(256, 256, 300, Math.PI + (i / 24) * Math.PI, Math.PI + ((i + 1) / 24) * Math.PI);
          c.fill();
        }
        c.textAlign = 'center';
        c.font = `italic 900 46px ${SERIF}`;
        c.fillStyle = '#fff4cf';
        c.fillText('MEGA', 256, 120);
        c.font = `900 78px ${SERIF}`;
        c.lineWidth = 8;
        c.strokeStyle = '#4a0610';
        c.strokeText('JACKPOT', 256, 196);
        const or = c.createLinearGradient(0, 140, 0, 200);
        or.addColorStop(0, '#fff7d6');
        or.addColorStop(1, '#d9a932');
        c.fillStyle = or;
        c.fillText('JACKPOT', 256, 196);
        for (const x of [196, 256, 316]) { c.save(); c.scale(0.42, 0.42); dessinerSymbole(c, '7', x / 0.42, 236 / 0.42); c.restore(); }
      }),
    }));
    fronton.position.set(0, 2.07, 0.431);
    g.add(corps, arche, bordArche, fronton);

    // Vitre des rouleaux, cadre doré, ligne de paiement.
    const vitre = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.72), new THREE.MeshBasicMaterial({ color: 0x050303 }));
    vitre.position.set(0, 1.55, 0.426);
    g.add(vitre);
    for (const [x, y, l, h] of [[0, 1.93, 1.06, 0.04], [0, 1.17, 1.06, 0.04], [-0.53, 1.55, 0.04, 0.8], [0.53, 1.55, 0.04, 0.8]] as const) {
      const barre = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.04), metal());
      barre.position.set(x, y, 0.44);
      g.add(barre);
    }
    // Trois rouleaux : la bande montre trois symboles, celui du milieu est sur la ligne.
    const n = BANDE.length;
    for (let i = 0; i < 3; i++) {
      const texture = peinture(180, 128 * n, (c) => {
        BANDE.forEach((cle, k) => {
          const d = c.createLinearGradient(0, k * 128, 0, k * 128 + 128);
          d.addColorStop(0, '#e9e1cf');
          d.addColorStop(0.5, '#fffdf6');
          d.addColorStop(1, '#e9e1cf');
          c.fillStyle = d;
          c.fillRect(0, k * 128, 180, 128);
          c.fillStyle = '#00000014';
          c.fillRect(0, k * 128, 180, 2);
          c.save();
          c.scale(0.8, 0.8);
          dessinerSymbole(c, cle, 90 / 0.8, (k * 128 + 64) / 0.8);
          c.restore();
        });
      });
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.y = 3 / n;
      texture.offset.y = (n - 2) / n;
      const bande = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.66), new THREE.MeshBasicMaterial({ map: texture }));
      bande.position.set(-0.32 + i * 0.32, 1.55, 0.43);
      this.rouleaux.push(texture);
      g.add(bande);
      // Ombre en haut et en bas : la bande paraît enroulée sur un tambour.
      const tambour = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.66), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false,
        map: peinture(16, 128, (c) => {
          const d = c.createLinearGradient(0, 0, 0, 128);
          d.addColorStop(0, '#000000f0');
          d.addColorStop(0.3, '#00000030');
          d.addColorStop(0.42, '#ffffff22');
          d.addColorStop(0.5, '#00000000');
          d.addColorStop(0.7, '#00000030');
          d.addColorStop(1, '#000000f0');
          c.fillStyle = d;
          c.fillRect(0, 0, 16, 128);
        }),
      }));
      tambour.position.set(bande.position.x, 1.55, 0.432);
      g.add(tambour);
    }
    for (const x of [-0.16, 0.16]) {
      const separation = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.7, 0.02), chrome);
      separation.position.set(x, 1.55, 0.435);
      g.add(separation);
    }
    const ligne = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.85 }));
    ligne.position.set(0, 1.55, 0.437);
    g.add(ligne);
    for (const x of [-0.52, 0.52]) {
      const fleche = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 3), new THREE.MeshBasicMaterial({ color: 0xff3a3a }));
      fleche.rotation.z = x < 0 ? -Math.PI / 2 : Math.PI / 2;
      fleche.position.set(x, 1.55, 0.45);
      g.add(fleche);
    }

    // Guirlande d'ampoules : autour de l'arche et sur les flancs.
    const ampoule = new THREE.SphereGeometry(0.026, 10, 8);
    const poser = (x: number, y: number, z: number, k: number) => {
      const couleur = k % 2 ? 0xffd36a : 0xff5a4a;
      const m = new THREE.Mesh(ampoule, new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: 1, roughness: 0.3 }));
      m.position.set(x, y, z);
      g.add(m);
      this.ampoules.push(m);
    };
    let k = 0;
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI;
      poser(Math.cos(a) * 0.6, 2.07 + Math.sin(a) * 0.6, 0.46, k++);
    }
    for (const x of [-0.6, 0.6]) for (let i = 0; i < 9; i++) poser(x, 0.35 + i * 0.2, 0.44, k++);

    // Afficheur LED qui défile, au-dessus de la vitre.
    this.afficheurMachine = peinture(1024, 64, (c) => {
      c.fillStyle = '#100404';
      c.fillRect(0, 0, 1024, 64);
      c.font = 'bold 40px monospace';
      c.textBaseline = 'middle';
      c.fillStyle = '#ff5a3a';
      c.shadowColor = '#ff3a1a';
      c.shadowBlur = 10;
      c.fillText('★ 7 7 7 = x100 ★ GAIN MAX x100 ★ TENTE TA CHANCE ★ ', 8, 34);
    });
    this.afficheurMachine.wrapS = THREE.RepeatWrapping;
    this.afficheurMachine.repeat.x = 0.45;
    const led = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.09), new THREE.MeshBasicMaterial({ map: this.afficheurMachine }));
    led.position.set(0, 2.0, 0.436);
    led.scale.y = 0.75;
    g.add(led);

    // Table des gains sur la façade.
    const table = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.44), new THREE.MeshBasicMaterial({
      map: peinture(512, 250, (c) => {
        c.fillStyle = '#1a0508';
        c.fillRect(0, 0, 512, 250);
        c.strokeStyle = '#d9a932';
        c.lineWidth = 4;
        c.strokeRect(6, 6, 500, 238);
        c.textAlign = 'center';
        c.fillStyle = '#ecd9a0';
        c.font = `900 26px ${SERIF}`;
        c.fillText('TABLE DES GAINS', 256, 36);
        const lignes: [string, string][] = [['7', 'x100'], ['CLOCHE', 'x30'], ['ETOILE', 'x15'], ['CERISE', 'x8'], ['NEURONE', 'x5']];
        lignes.forEach(([cle, gain], i) => {
          const y = 66 + i * 36;
          for (let j = 0; j < 3; j++) { c.save(); c.scale(0.28, 0.28); dessinerSymbole(c, cle, (150 + j * 40) / 0.28, y / 0.28); c.restore(); }
          c.textAlign = 'left';
          c.font = `900 28px ${SERIF}`;
          c.fillStyle = i === 0 ? '#ffd36a' : '#f4eee0';
          c.fillText(gain, 290, y + 10);
        });
        c.textAlign = 'center';
        c.font = '18px system-ui, sans-serif';
        c.fillStyle = '#b9ae9a';
        c.fillText('2 cerises = x2', 256, 238);
      }),
    }));
    table.position.set(0, 0.74, 0.426);
    g.add(table);

    // Tablette, bouton SPIN lumineux, bac à pièces rempli.
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.5), metal());
    plaque.position.set(0, 1.08, 0.55);
    this.boutonSpin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.05, 24), new THREE.MeshStandardMaterial({ color: 0xff2a3a, emissive: 0xff2a3a, emissiveIntensity: 0.8, roughness: 0.25 }));
    this.boutonSpin.position.set(0.3, 1.145, 0.62);
    const bague = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 24), chrome);
    bague.rotation.x = Math.PI / 2;
    bague.position.set(0.3, 1.125, 0.62);
    const fente = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.05), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x33ff88, emissiveIntensity: 0.4 }));
    fente.position.set(-0.3, 1.13, 0.62);
    g.add(plaque, this.boutonSpin, bague, fente);
    const bac = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.3), chrome);
    bac.position.set(0, 0.36, 0.52);
    g.add(bac);
    const piece = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16);
    const or = metal(0xffc94a);
    for (let i = 0; i < 26; i++) {
      const p = new THREE.Mesh(piece, or);
      p.position.set(-0.33 + Math.random() * 0.66, 0.44 + Math.random() * 0.05, 0.42 + Math.random() * 0.2);
      p.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI, (Math.random() - 0.5) * 0.9);
      g.add(p);
    }
    // Lumière chaude qui sort de la machine et s'emballe sur un gain.
    this.lumiereMachine = new THREE.PointLight(0xff6a3a, 2.5, 4.5, 1.6);
    this.lumiereMachine.position.set(0, 1.7, 1.0);
    g.add(this.lumiereMachine);

    // Levier chromé à boule rouge, sur son articulation.
    const levier = new THREE.Group();
    levier.position.set(0.68, 1.35, 0.1);
    const rotule = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 20), chrome);
    rotule.rotation.z = Math.PI / 2;
    rotule.position.set(0.66, 1.35, 0.1);
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.7, 12), chrome);
    tige.position.y = 0.35;
    const boule = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 16), new THREE.MeshStandardMaterial({ color: 0xd9142a, roughness: 0.15, metalness: 0.2, emissive: 0x5a0610, emissiveIntensity: 0.6 }));
    boule.position.y = 0.74;
    levier.add(tige, boule);
    g.add(rotule, levier);
    this.titre(g, 'La Machine à Sous', 'Trois identiques · jackpot', 3.3);
    this.stations.set('machine', g);
    this.rendreCliquable(g, { type: 'jeu', jeu: 'machine' });
    return levier;
  }

  /** Gain à la machine : toute la guirlande clignote, plus longtemps pour un gros gain. */
  machineFete(palier: number): void {
    this.machineEtat = { mode: 'gain', jusqua: performance.now() + 1500 + palier * 900 };
  }

  /** Guirlande, bouton SPIN, afficheur et lumière de la machine. */
  private animerMachine(t: number): void {
    if (this.machineEtat.mode === 'gain' && performance.now() > this.machineEtat.jusqua) this.machineEtat.mode = 'attente';
    const mode = this.machineEtat.mode;
    const n = this.ampoules.length;
    this.ampoules.forEach((m, i) => {
      let allumee: boolean;
      if (etat.calme) allumee = true;
      else if (mode === 'gain') allumee = Math.floor(t * 9) % 2 === 0;
      else if (mode === 'tourne') allumee = (i + Math.floor(t * 28)) % 4 < 2;
      else allumee = (i - Math.floor(t * 7) + n * 10) % 6 < 2 || (i + Math.floor(t * 7)) % 11 === 0;
      m.material.emissiveIntensity = allumee ? (mode === 'gain' ? 3 : 2) : 0.12;
    });
    if (mode === 'gain' && !etat.calme) for (const m of this.ampoules) m.material.emissive.setHex(Math.floor(t * 4.5) % 2 ? 0xffffff : 0xffd36a);
    else this.ampoules.forEach((m, i) => m.material.emissive.setHex(i % 2 ? 0xffd36a : 0xff5a4a));
    this.boutonSpin.material.emissiveIntensity = etat.calme ? 0.8 : 0.5 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5));
    if (!etat.calme) this.afficheurMachine.offset.x = (t * (mode === 'tourne' ? 0.25 : 0.06)) % 1;
    this.lumiereMachine.intensity = mode === 'gain' && !etat.calme ? 3 + 4 * (Math.floor(t * 9) % 2) : mode === 'tourne' ? 3.5 : 2.5;
  }

  /** Levier tiré, puis les rouleaux s'arrêtent un par un ; le dernier traîne si c'était presque. */
  async tournerRouleaux(symboles: readonly string[], presque: boolean): Promise<void> {
    const n = BANDE.length;
    void animer(500, (t) => { this.levier.rotation.x = Math.sin(t * Math.PI) * 0.9; });
    const departs = this.rouleaux.map((r) => r.offset.y);
    // Le symbole tiré s'arrête au milieu des trois visibles, sur la ligne de paiement.
    const arrivees = symboles.map((s, i) => Math.floor(departs[i]!) + 6 + i * 3 + (n - 2 - Math.max(0, BANDE.indexOf(s))) / n);
    this.machineEtat = { mode: 'tourne', jusqua: 0 };
    const fins = [1300, 1900, presque ? 3300 : 2500];
    const total = fins[2]!;
    await animer(total, (t) => {
      this.rouleaux.forEach((r, i) => {
        const u = Math.min(1, (t * total) / fins[i]!);
        r.offset.y = departs[i]! + (arrivees[i]! - departs[i]!) * (1 - (1 - u) ** 3);
      });
    });
    this.rouleaux.forEach((r, i) => { r.offset.y = ((arrivees[i]! % 1) + 1) % 1; });
    if (this.machineEtat.mode === 'tourne') this.machineEtat = { mode: 'attente', jusqua: 0 };
  }

  // ---------- Ticket à gratter ----------

  private construireGrattage(): (cases: readonly string[]) => void {
    const g = this.station('grattage', 0x152238);
    // Comptoir de buraliste : meuble en bois, plateau doré, présentoir de tickets au fond.
    const bois = mat(0x3a2216, 0.55);
    const meuble = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.9), bois);
    meuble.position.y = 0.72;
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 1.0), metal());
    plateau.position.y = 1.25;
    const fond = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.08), bois);
    fond.position.set(0, 1.83, -0.4);
    g.add(meuble, plateau, fond);
    // Tickets neufs accrochés au présentoir, en carnets de couleurs.
    const couleurs = ['#1c2c4a', '#9e1f2d', '#1f5e3a', '#6b3fa0', '#b5651d'];
    couleurs.forEach((couleur, i) => {
      const neuf = peinture(128, 192, (c) => {
        c.fillStyle = '#f4eee0';
        c.fillRect(0, 0, 128, 192);
        c.fillStyle = couleur;
        c.fillRect(8, 8, 112, 40);
        c.fillStyle = '#a9adb3';
        for (let k = 0; k < 6; k++) c.fillRect(14 + (k % 2) * 54, 62 + Math.floor(k / 2) * 40, 46, 32);
      });
      for (let k = 0; k < 3; k++) {
        const feuille = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.45), new THREE.MeshStandardMaterial({ map: neuf, roughness: 0.95 }));
        feuille.position.set(-0.84 + i * 0.42, 1.88 - k * 0.012, -0.35 + k * 0.012);
        feuille.rotation.z = (k - 1) * 0.06;
        g.add(feuille);
      }
    });
    const pupitre = new THREE.Group();
    pupitre.position.set(0, 1.38, 0.12);
    pupitre.rotation.x = -Math.PI / 2 + 0.25;
    pupitre.rotation.z = 0.05;
    const canevas = document.createElement('canvas');
    canevas.width = 512;
    canevas.height = 384;
    const texture = new THREE.CanvasTexture(canevas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const dessiner = (cases: readonly string[]) => {
      const c = canevas.getContext('2d')!;
      c.fillStyle = '#f4eee0';
      c.fillRect(0, 0, 512, 384);
      c.fillStyle = '#1c2c4a';
      c.font = `bold 34px ${SERIF}`;
      c.textAlign = 'center';
      c.fillText('Ticket des Souvenirs', 256, 44);
      for (let i = 0; i < 9; i++) {
        const x = 96 + (i % 3) * 112, y = 70 + Math.floor(i / 3) * 102;
        const valeur = cases[i];
        if (valeur) {
          c.fillStyle = '#fffaf0';
          c.fillRect(x, y, 96, 88);
          c.fillStyle = valeur === 'x20' ? '#9e1f2d' : '#1c2c4a';
          c.font = `bold 38px ${SERIF}`;
          c.fillText(valeur, x + 48, y + 58);
        } else {
          const argent = c.createLinearGradient(x, y, x + 96, y + 88);
          argent.addColorStop(0, '#a9adb3');
          argent.addColorStop(0.5, '#e6e8eb');
          argent.addColorStop(1, '#8e9299');
          c.fillStyle = argent;
          c.fillRect(x, y, 96, 88);
          c.fillStyle = '#6d7178';
          c.font = 'bold 26px system-ui, sans-serif';
          c.fillText('?', x + 48, y + 54);
        }
      }
      texture.needsUpdate = true;
    };
    dessiner([]);
    // Le ticket en cours : une feuille posée sur le comptoir, un peu relevée vers le joueur.
    const feuille = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.72), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.25 }));
    pupitre.add(feuille);
    g.add(pupitre);
    this.titre(g, 'Le Ticket à Gratter', 'Trois pareils sur une ligne', 3.0);
    this.stations.set('grattage', g);
    this.rendreCliquable(g, { type: 'jeu', jeu: 'grattage' });
    return dessiner;
  }

  /** Montre les cases déjà grattées du ticket (chaînes vides = encore couvertes). */
  majTicket(cases: readonly string[]): void {
    this.ticket(cases);
  }

  private construireArcade(): void {
    const g = this.station('arcade', 0x0f2a20);
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.8), mat(0x1d1410, 0.35));
    caisson.position.y = 1.17;
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.58), new THREE.MeshBasicMaterial({ color: 0x14523c }));
    ecran.position.set(0, 1.55, 0.41);
    g.add(caisson, ecran);
    this.titre(g, 'Arcade', 'Casse-mémoire', 2.7);
    this.rendreCliquable(g, { type: 'arcade' });
  }

  // ---------- Gauche : Hall of Fame ----------

  /** Stèle de marbre noir, coupe dorée au sommet : les meilleurs records de neurones. */
  private construireHallOfFame(): (liste: readonly EntreeClassement[], monNom: string | null) => void {
    const g = this.station('classement', 0x2a1018);
    // Près de l'entrée : tournée vers la caméra du hall plutôt que vers le centre, pour être lue de face.
    g.lookAt(REGARD_STELE);
    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.22), mat(0x120b0c, 0.25));
    stele.position.set(0, 1.5, -0.05);
    const cadre = new THREE.Mesh(new THREE.BoxGeometry(2.02, 2.62, 0.16), metal());
    cadre.position.set(0, 1.5, -0.1);
    const canevas = document.createElement('canvas');
    canevas.width = 512;
    canevas.height = 680;
    const texture = new THREE.CanvasTexture(canevas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const tableau = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 2.34), new THREE.MeshBasicMaterial({ map: texture }));
    tableau.position.set(0, 1.5, 0.065);
    // Coupe : profil tourné (pied, tige, vasque), deux anses.
    const profil = [[0, 0], [0.24, 0], [0.24, 0.05], [0.07, 0.1], [0.05, 0.28], [0.1, 0.34], [0.26, 0.48], [0.3, 0.7], [0.27, 0.72], [0.2, 0.52], [0, 0.44]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const coupe = new THREE.Group();
    coupe.add(new THREE.Mesh(new THREE.LatheGeometry(profil, 40), metal(0xe0b44a)));
    for (const cote of [-1, 1]) {
      const anse = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 24, Math.PI * 1.2), metal(0xe0b44a));
      anse.position.set(cote * 0.3, 0.55, 0);
      anse.rotation.z = cote > 0 ? -Math.PI * 0.6 : Math.PI * 1.6;
      coupe.add(anse);
    }
    coupe.position.set(0, 2.84, 0);
    coupe.scale.setScalar(0.8);
    g.add(cadre, stele, tableau, coupe);
    this.titre(g, 'Hall of Fame', 'Records de neurones', 3.95);
    this.rendreCliquable(g, { type: 'classement' });
    const dessiner = (liste: readonly EntreeClassement[], monNom: string | null) => {
      const c = canevas.getContext('2d')!;
      const fond = c.createLinearGradient(0, 0, 0, 680);
      fond.addColorStop(0, '#24151a');
      fond.addColorStop(1, '#0c0708');
      c.fillStyle = fond;
      c.fillRect(0, 0, 512, 680);
      c.strokeStyle = '#c9a24b';
      c.lineWidth = 3;
      c.strokeRect(14, 14, 484, 652);
      c.lineWidth = 1;
      c.strokeRect(22, 22, 468, 636);
      c.textAlign = 'center';
      c.fillStyle = '#ecd9a0';
      c.font = `bold 50px ${SERIF}`;
      c.fillText('HALL OF FAME', 256, 86);
      c.fillStyle = '#b9ae9a';
      c.font = '22px system-ui, sans-serif';
      c.fillText('Plus hauts soldes atteints', 256, 120);
      c.fillStyle = '#c9a24b';
      c.fillRect(156, 138, 200, 2);
      if (!liste.length) {
        c.fillStyle = '#ecd9a0';
        c.font = `italic 30px ${SERIF}`;
        c.fillText('Personne encore.', 256, 330);
        c.fillStyle = '#b9ae9a';
        c.font = '24px system-ui, sans-serif';
        c.fillText('Le premier nom gravé ici', 256, 380);
        c.fillText('pourrait être le tien.', 256, 412);
      }
      const MEDAILLES = ['#f1c95a', '#cfd3dc', '#cd8a50'];
      liste.slice(0, 9).forEach((l, i) => {
        const y = 186 + i * 54;
        if (monNom && l.nom === monNom) {
          c.fillStyle = '#c9a24b33';
          c.fillRect(30, y - 24, 452, 46);
        }
        c.beginPath();
        c.arc(62, y, 19, 0, Math.PI * 2);
        c.fillStyle = MEDAILLES[i] ?? '#3a2a22';
        c.fill();
        c.fillStyle = i < 3 ? '#1b1310' : '#ecd9a0';
        c.font = `bold 20px ${SERIF}`;
        c.textAlign = 'center';
        c.fillText(String(l.rang), 62, y + 7);
        c.textAlign = 'left';
        c.fillStyle = i < 3 ? '#f4eee0' : '#d8cfbf';
        c.font = `${i < 3 ? 'bold ' : ''}27px system-ui, sans-serif`;
        c.fillText(l.nom, 96, y + 9, 230);
        c.textAlign = 'right';
        c.fillStyle = MEDAILLES[i] ?? '#c9a24b';
        c.font = `bold 26px ${SERIF}`;
        c.fillText(l.neurones.toLocaleString('fr-FR'), 476, y + 9);
      });
      texture.needsUpdate = true;
    };
    dessiner([], null);
    return dessiner;
  }

  /** Redessine la stèle du Hall of Fame. */
  majClassement(liste: readonly EntreeClassement[], monNom: string | null): void {
    this.tableauHonneur(liste, monNom);
  }

  /** Bandes LED, lustres, projecteurs, paillettes. */
  private illuminer(): void {
    const d = this.decor;
    for (const y of [1.65, 10.35]) d.anneau(0, y, 0, RAYON_SALLE - 0.35, 0.035);
    for (const x of [-7, 7]) for (const [rayon, y] of [[1.1, 13.4], [0.75, 13.85], [0.4, 14.25]] as const) d.anneau(x, y, -2, rayon);
    for (const [angle, couleur] of [[-80, 0xffd070], [-50, 0xff6a7a], [50, 0x7ab8ff], [80, 0xffd070]] as const) {
      const p = surCercle(angle, 10);
      d.faisceau(p.x, p.z, couleur);
    }
    d.semerPaillettes(300);
  }

  /** Grand gain : les lumières s'emballent et l'or pleut. */
  feter(force = 1): void {
    this.decor.feter(1.5 + force * 1.5);
    const angles = force >= 3 ? [-75, -50, -25, 0, 25, 50, 75] : [-60, -30, 0, 30, 60];
    for (const angle of angles) this.gerbe(surCercle(angle, 5, 6), 0xffd36a, 40 * force);
    if (force >= 3) for (const t of this.tableaux.values()) if (t.obtenu) this.gerbe(t.groupe.localToWorld(new THREE.Vector3(0, 0, 0.5)), RARETE_COULEUR[t.s.rarete], 15 * force);
  }

  // ---------- Tableaux du musée : mur courbe au fond ----------

  /** Clic sur un tableau : il bondit, s'illumine et lâche une gerbe de sa couleur. */
  mettreEnAvant(id: string): void {
    const t = this.tableaux.get(id);
    if (!t?.obtenu) return;
    this.enAvant = { id, t0: performance.now() };
    const force = { commun: 1, rare: 1.5, epique: 2.2, legendaire: 3 }[t.s.rarete];
    this.gerbe(t.groupe.localToWorld(new THREE.Vector3(0, 0, 0.4)), RARETE_COULEUR[t.s.rarete], Math.round(40 * force), 0.5);
  }

  /** Aura des tableaux obtenus : pulsation selon la rareté, rayons qui tournent, paillettes des légendaires. */
  private animerTableaux(t: number): void {
    const maintenant = performance.now();
    const paillettes = !etat.calme && t > this.prochainesPaillettes;
    if (paillettes) this.prochainesPaillettes = t + 0.7;
    for (const tab of this.tableaux.values()) {
      if (!tab.obtenu) continue;
      const a = AURA[tab.s.rarete];
      const base = { commun: 0.25, rare: 0.45, epique: 0.6, legendaire: 0.85 }[tab.s.rarete];
      // Phase propre à chaque tableau, pour que le mur scintille au lieu de clignoter en bloc.
      const phase = tab.groupe.position.x * 1.7 + tab.groupe.position.y;
      const onde = etat.calme ? 0 : Math.sin(t * (1.6 + a.pulse * 2) + phase);
      tab.lueur.material.opacity = base * (1 + a.pulse * 0.5 * onde);
      const taille = 3.4 * (1 + a.pulse * 0.12 * onde);
      tab.lueur.scale.set(taille, taille, 1);
      if (tab.s.rarete !== 'commun') tab.cadre.material.emissiveIntensity = (tab.s.rarete === 'legendaire' ? 0.7 : 0.3) * (1 + a.pulse * onde);
      if (tab.aura.visible && !etat.calme) {
        tab.aura.material.rotation = t * (tab.s.rarete === 'legendaire' ? 0.35 : 0.2) + phase;
        tab.aura.material.opacity = a.rayons * (0.75 + 0.25 * onde);
      }
      if (paillettes && a.paillettes && Math.random() < 0.6) {
        const p = new THREE.Vector3((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 2.1, 0.3);
        this.gerbe(tab.groupe.localToWorld(p), 0xfff1c0, 5, 0.08);
      }
      if (tab.objet && !etat.calme) {
        const modele = tab.objet.userData.modele as THREE.Group;
        modele.rotation.y = t * 0.6 + phase;
        (modele.userData.anime as ((t: number) => void) | undefined)?.(t + phase);
      }
      // Bond du tableau cliqué : grossit vite, retombe avec un petit rebond.
      let echelle = 1;
      if (this.enAvant?.id === tab.s.id) {
        const u = (maintenant - this.enAvant.t0) / (etat.calme ? 1 : 700);
        if (u >= 1) this.enAvant = null;
        else echelle = 1 + 0.28 * Math.sin(u * Math.PI) * (1 - u * 0.5);
        const eclat = Math.sin(Math.min(1, u) * Math.PI);
        tab.lueur.material.opacity = Math.min(1, tab.lueur.material.opacity + 0.6 * eclat);
        // Rares et mieux : la couronne de rayons s'embrase pendant le bond.
        if (tab.s.rarete !== 'commun') {
          tab.aura.visible = u < 1 || a.rayons > 0;
          tab.aura.material.opacity = Math.max(a.rayons, eclat);
          const taille = (tab.s.rarete === 'legendaire' ? 4.6 : 3.8) * (1 + 0.6 * eclat);
          tab.aura.scale.set(taille, taille, 1);
          tab.aura.material.rotation += 0.04;
        }
      }
      tab.groupe.scale.setScalar(echelle);
    }
  }

  creerTableaux(catalogue: readonly Souvenir[]): void {
    catalogue.forEach((s, i) => {
      const groupe = new THREE.Group();
      groupe.position.copy(surCercle(-45 + (i % 10) * 10, RAYON_MUR, 9.0 - Math.floor(i / 10) * 2.1));
      groupe.lookAt(0, groupe.position.y, 0);
      const cadre = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.94, 0.08), new THREE.MeshStandardMaterial({ color: 0x6b5530, metalness: 0.55, roughness: 0.35 }));
      const toile = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.72), new THREE.MeshBasicMaterial({ map: this.textureTableau(s, false) }));
      toile.position.z = 0.05;
      // Lueur derrière le tableau, de la couleur de sa rareté, une fois obtenu.
      const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: RARETE_COULEUR[s.rarete], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
      lueur.scale.set(3.4, 3.4, 1);
      lueur.position.z = -0.15;
      lueur.visible = false;
      lueur.raycast = () => {};
      // Aura des grandes raretés : couronne de rayons qui tourne derrière le cadre.
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rayons, color: RARETE_COULEUR[s.rarete], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: AURA[s.rarete].rayons }));
      aura.scale.set(s.rarete === 'legendaire' ? 4.6 : 3.8, s.rarete === 'legendaire' ? 4.6 : 3.8, 1);
      aura.position.z = -0.2;
      aura.visible = false;
      aura.raycast = () => {};
      groupe.add(aura, lueur, cadre, toile);
      // Épiques et légendaires : une fois obtenus, leur objet 3D tourne sur un socle, dans la niche du cadre.
      let objet: THREE.Group | undefined;
      const modele = objet3D(s.id);
      if (modele) {
        objet = new THREE.Group();
        const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.1, 32), metal());
        socle.position.y = -0.66;
        modele.scale.multiplyScalar(1.05);
        modele.position.y = -0.61;
        objet.add(socle, modele);
        objet.position.z = 0.34;
        objet.visible = false;
        objet.userData.modele = modele;
        groupe.add(objet);
      }
      this.scene.add(groupe);
      this.tableaux.set(s.id, { objet, lueur, aura, groupe, cadre, toile, s, obtenu: false });
      this.rendreCliquable(groupe, { type: 'souvenir', id: s.id });
    });
  }

  majTableaux(musee: readonly string[]): void {
    const possedes = new Set(musee);
    for (const t of this.tableaux.values()) {
      const obtenu = possedes.has(t.s.id);
      if (obtenu === t.obtenu) continue;
      t.obtenu = obtenu;
      if (obtenu) this.chargerImage(t.s);
      this.peindre(t, obtenu);
      const couleur = obtenu ? RARETE_COULEUR[t.s.rarete] : 0x6b5530;
      t.cadre.material.color.setHex(couleur);
      t.cadre.material.emissive.setHex(obtenu && t.s.rarete !== 'commun' ? couleur : 0x000000);
      t.cadre.material.emissiveIntensity = t.s.rarete === 'legendaire' ? 0.7 : 0.3;
      t.lueur.visible = obtenu;
      if (t.objet) t.objet.visible = obtenu;
      t.aura.visible = obtenu && AURA[t.s.rarete].rayons > 0;
      t.lueur.material.opacity = { commun: 0.25, rare: 0.45, epique: 0.6, legendaire: 0.85 }[t.s.rarete];
    }
  }

  /** Remplace la toile d'un tableau en libérant l'ancienne texture. */
  private peindre(t: Tableau, obtenu: boolean): void {
    t.toile.material.map?.dispose();
    t.toile.material.map = this.textureTableau(t.s, obtenu);
    t.toile.material.needsUpdate = true;
  }

  private chargerImage(s: Souvenir): void {
    if (!s.image || this.images.has(s.id)) return;
    const img = new Image();
    img.onload = () => {
      this.images.set(s.id, img);
      const t = this.tableaux.get(s.id);
      if (t?.obtenu) this.peindre(t, true);
    };
    img.src = `/${s.image}`;
  }

  private textureTableau(s: Souvenir, obtenu: boolean): THREE.CanvasTexture {
    const img = this.images.get(s.id);
    return peinture(256, 320, (g) => {
      g.fillStyle = obtenu ? '#14100e' : '#1d1412';
      g.fillRect(0, 0, 256, 320);
      g.textAlign = 'center';
      g.fillStyle = obtenu ? '#f4eee0' : '#6b5530';
      if (!obtenu) {
        g.font = `bold 140px ${SERIF}`;
        g.fillText('?', 128, 200);
      } else if (aUnObjet3D(s.id)) {
        // Niche éclairée : l'objet 3D tourne devant, le titre est en haut.
        const fond = g.createRadialGradient(128, 190, 10, 128, 190, 200);
        fond.addColorStop(0, '#4a3828');
        fond.addColorStop(1, '#0c0806');
        g.fillStyle = fond;
        g.fillRect(0, 0, 256, 320);
        const faisceau = g.createLinearGradient(0, 60, 0, 320);
        faisceau.addColorStop(0, '#fff3d044');
        faisceau.addColorStop(1, '#fff3d000');
        g.fillStyle = faisceau;
        g.beginPath();
        g.moveTo(98, 60);
        g.lineTo(158, 60);
        g.lineTo(236, 320);
        g.lineTo(20, 320);
        g.fill();
        g.fillStyle = '#14100ee6';
        g.fillRect(0, 0, 256, 60);
        g.fillStyle = '#ecd9a0';
        g.font = 'bold 20px system-ui';
        g.fillText(s.titre.slice(0, 22), 128, 28);
        g.font = '16px system-ui';
        g.fillStyle = '#aaa';
        g.fillText(String(s.annee), 128, 50);
      } else if (img) {
        const ratio = Math.max(256 / img.width, 250 / img.height);
        g.drawImage(img, (256 - img.width * ratio) / 2, (250 - img.height * ratio) / 2, img.width * ratio, img.height * ratio);
        g.fillStyle = '#14100ee6';
        g.fillRect(0, 250, 256, 70);
        g.fillStyle = '#ecd9a0';
        g.font = 'bold 20px system-ui';
        g.fillText(s.titre.slice(0, 22), 128, 280);
        g.font = '18px system-ui';
        g.fillStyle = '#aaa';
        g.fillText(String(s.annee), 128, 306);
      } else {
        g.font = 'bold 26px system-ui';
        let ligne = '';
        let y = 120;
        for (const m of s.titre.split(' ')) {
          if (g.measureText(ligne + m).width > 220) { g.fillText(ligne, 128, y); ligne = ''; y += 32; }
          ligne += m + ' ';
        }
        g.fillText(ligne, 128, y);
        g.font = '22px system-ui';
        g.fillStyle = '#aaa';
        g.fillText(String(s.annee), 128, 290);
      }
    });
  }

  // ---------- Effets exposés à l'interface ----------

  positionTableau(id: string): THREE.Vector3 | null {
    const t = this.tableaux.get(id);
    return t ? t.groupe.localToWorld(new THREE.Vector3(0, 0, 0.4)) : null;
  }

  positionJeu(jeu: NomJeu): THREE.Vector3 {
    return this.stations.get(jeu)!.localToWorld(new THREE.Vector3(0, 2.2, 0.4));
    // (localToWorld applique aussi l'agrandissement des jeux)
  }

  /** Gerbe de particules à une position donnée. */
  gerbe(position: THREE.Vector3, couleur = 0xe3c577, nombre = 120, vitesse = 1): void {
    if (etat.calme) return;
    const pos = new Float32Array(nombre * 3);
    const vit: THREE.Vector3[] = [];
    for (let i = 0; i < nombre; i++) {
      pos.set([position.x, position.y, position.z], i * 3);
      vit.push(new THREE.Vector3((Math.random() - 0.5) * 0.25 * vitesse, Math.random() * 0.25 * vitesse, (Math.random() - 0.5) * 0.25 * vitesse));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: couleur, size: 0.12, transparent: true, opacity: 1 }));
    this.scene.add(points);
    // Gravité proportionnelle au carré de la vitesse : les paillettes lentes flottent.
    this.gerbes.push({ points, vit, vie: 70, gravite: 0.006 * vitesse * vitesse });
  }

  gerbesSurTousLesTableaux(): void {
    for (const t of this.tableaux.values()) this.gerbe(t.groupe.localToWorld(new THREE.Vector3(0, 0, 0.5)), RARETE_COULEUR[t.s.rarete], 40);
  }

  /** Intensité des lumières (0 à 1), pour éteindre le musée en cas de défaite. */
  lumiere(niveau: number): void {
    for (const l of this.lumieres) l.intensity = l.userData.base * niveau;
  }

  // ---------- Caméra ----------

  private definirVues(): void {
    this.vues.set('hall', { pos: new THREE.Vector3(0, 8.5, 14), cible: new THREE.Vector3(0, 2.6, -3) });
    this.vues.set('caisses', { pos: new THREE.Vector3(-1.2, 4.2, 6.2), cible: new THREE.Vector3(1.3, 1.6, 0) });
    this.vues.set('musee', { pos: new THREE.Vector3(0, 6.2, 3.8), cible: new THREE.Vector3(1.6, 5.9, -14) });
    // Hall of Fame : face à la stèle, cadrée plein écran (tableau au centre, coupe en haut).
    const stele = surCercle(ANGLES.classement, RAYON_JEUX);
    const devant = REGARD_STELE.clone().sub(stele).setY(0).normalize();
    const centre = stele.clone().setY(1.72 * ECHELLE_JEUX);
    this.vues.set('classement', { pos: centre.clone().addScaledVector(devant, 4.1 * ECHELLE_JEUX), cible: centre });
    for (const jeu of ['roulette', 'roue', 'machine', 'grattage'] as const) {
      const station = surCercle(ANGLES[jeu], RAYON_JEUX);
      const dehors = station.clone().normalize();
      // Cible décalée à droite : le jeu reste visible à gauche du panneau latéral.
      const droite = new THREE.Vector3().crossVectors(dehors, new THREE.Vector3(0, 1, 0));
      const reglages: Record<typeof jeu, [number, number, number, number]> = { roulette: [1.1, 3.1, 1.0, 1.0], roue: [2.5, 5.4, 0.4, 1.7], machine: [1.6, 4.4, 0.8, 1.4], grattage: [1.4, 3.3, 1.4, 1.0] };
      const [hauteur, distance, dessus, decalage] = reglages[jeu];
      const pos = station.clone().addScaledVector(dehors, -distance * ECHELLE_JEUX).add(new THREE.Vector3(0, (hauteur + dessus) * ECHELLE_JEUX, 0));
      this.vues.set(jeu, { pos, cible: station.clone().add(new THREE.Vector3(0, hauteur * ECHELLE_JEUX, 0)).addScaledVector(droite, decalage * ECHELLE_JEUX) });
      // Croupier face à la caméra : derrière la roulette, à droite de la roue, à gauche des autres jeux.
      const [derriere, aGauche, y] = POSTES_CROUPIER[jeu];
      this.postesCroupier[jeu] = {
        pos: station.clone().addScaledVector(dehors, derriere * ECHELLE_JEUX).addScaledVector(droite, -aGauche * ECHELLE_JEUX).setY(y * ECHELLE_JEUX),
        regard: pos,
      };
    }
  }

  private copie(v: Vue): Vue {
    return { pos: v.pos.clone(), cible: v.cible.clone() };
  }

  /** Voyage de la caméra vers un lieu (instantané en mode calme). */
  allerA(lieu: Lieu): Promise<void> {
    const vers = this.vues.get(lieu)!;
    this.lieu = lieu;
    if (lieu in this.postesCroupier) this.deplacerCroupier(this.postesCroupier[lieu as NomJeu]);
    if (lieu === 'caisses') this.deplacerCroupier(POSTE_CROUPIER);
    this.trajet?.fin();
    this.trajet = null;
    if (etat.calme) {
      this.vue = this.copie(vers);
      return Promise.resolve();
    }
    return new Promise((ok) => {
      const distance = this.vue.pos.distanceTo(vers.pos) + this.vue.cible.distanceTo(vers.cible);
      this.trajet = { de: this.copie(this.vue), vers, t0: performance.now(), duree: Math.min(1800, 600 + distance * 60), fin: ok };
    });
  }

  // ---------- Boucle et interaction ----------

  private image(): void {
    this.horloge.update();
    const t = this.horloge.getElapsed();
    if (!etat.calme && !this.saut) this.animerCroupier(this.horloge.getDelta());
    if (this.trajet) {
      const { de, vers, t0, duree, fin } = this.trajet;
      const u = Math.min(1, (performance.now() - t0) / duree);
      const e = adoucir(u);
      this.vue.pos.lerpVectors(de.pos, vers.pos, e);
      // Arc vers le haut pendant le trajet : effet de grue de cinéma.
      this.vue.pos.y += Math.sin(u * Math.PI) * 1.2;
      this.vue.cible.lerpVectors(de.cible, vers.cible, e);
      if (u >= 1) {
        this.trajet = null;
        fin();
      }
    }
    // En portrait : on recule pour garder la scène dans le cadre.
    const recul = this.aspect < 1 ? 1 + (1 - this.aspect) * 1.1 : 1;
    this.camera.position.copy(this.vue.cible).addScaledVector(this.vue.pos.clone().sub(this.vue.cible), recul);
    if (this.lieu === 'hall' && !this.trajet) this.camera.position.x += this.parallaxe;
    this.camera.lookAt(this.vue.cible);
    if (!etat.calme) {
      this.caisse.rotation.y = Math.sin(t * 0.7) * 0.35;
      if (!this.saut) this.croupier.scale.y = 1 + Math.sin(t * 2) * 0.008;
      this.hologramme.rotation.y = t * 0.5;
      this.hologramme.children.forEach((c, i) => { if (c instanceof THREE.Mesh) c.rotation.z = t * (0.3 + i * 0.25); });
    }
    if (this.saut) this.animerSaut();
    const musee = this.lieu === 'musee' && !this.trajet;
    this.decor.faisceauxVisibles = this.lieu === 'hall';
    for (const e of this.enseignes) e.visible = this.lieu === 'hall' || Boolean(this.trajet);
    // Vue du musée : les jeux s'effacent, seul le mur des souvenirs reste.
    for (const g of this.groupesJeux) g.visible = !musee;
    this.croupier.visible = !musee;
    const fov = (this.aspect < 1 ? 70 : 55) + (this.lieu === 'musee' ? 8 : this.lieu === 'hall' ? 12 : 0);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * 0.08;
      this.camera.updateProjectionMatrix();
    }
    this.decor.animer(t, etat.calme);
    this.animerTableaux(t);
    this.animerMachine(t);
    this.majGerbes();
    this.renderer.render(this.scene, this.camera);
  }

  private majGerbes(): void {
    for (const g of this.gerbes) {
      const pos = g.points.geometry.attributes.position as THREE.BufferAttribute;
      g.vit.forEach((v, i) => {
        v.y -= g.gravite;
        pos.setXYZ(i, pos.getX(i) + v.x, pos.getY(i) + v.y, pos.getZ(i) + v.z);
      });
      pos.needsUpdate = true;
      g.points.material.opacity = --g.vie / 70;
      if (g.vie <= 0) {
        this.scene.remove(g.points);
        g.points.geometry.dispose();
        g.points.material.dispose();
      }
    }
    for (let i = this.gerbes.length - 1; i >= 0; i--) if (this.gerbes[i]!.vie <= 0) this.gerbes.splice(i, 1);
  }

  private viser(e: PointerEvent | MouseEvent): ActionScene | null {
    const souris = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(souris, this.camera);
    // Un objet caché (jeux en vue du musée) ne doit pas intercepter le clic.
    const visible = (o: THREE.Object3D | null): boolean => !o || (o.visible && visible(o.parent));
    const touche = this.raycaster.intersectObjects(this.cliquables, true).find((i) => visible(i.object));
    return (touche?.object.userData.action as ActionScene | undefined) ?? null;
  }

  private ecouter(): void {
    this.canvas.addEventListener('pointermove', (e) => {
      const vise = this.viser(e);
      this.canvas.classList.toggle('survol', Boolean(vise));
      // Dans le hall seulement : une fois à un jeu, le croupier reste à son poste.
      if (this.lieu === 'hall') {
        if (vise?.type === 'jeu' || vise?.type === 'arcade') this.deplacerCroupier(this.postesCroupier[vise.type === 'jeu' ? vise.jeu : 'arcade']);
        if (vise?.type === 'caisses') this.deplacerCroupier(POSTE_CROUPIER);
      }
      this.parallaxe = (e.clientX / innerWidth - 0.5) * 0.8;
    });
    this.canvas.addEventListener('click', (e) => {
      // Devant le Hall of Fame, un clic n'importe où ramène au hall.
      if (this.lieu === 'classement') return void this.allerA('hall');
      const a = this.viser(e);
      if (a) this.surAction(a);
    });
  }

  private redimensionner(): void {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.aspect = innerWidth / innerHeight;
    this.camera.aspect = this.aspect;
    this.camera.fov = this.aspect < 1 ? 70 : 55;
    this.camera.updateProjectionMatrix();
  }
}
