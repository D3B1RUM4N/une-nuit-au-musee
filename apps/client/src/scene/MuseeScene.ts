// Scène 3D du musée : tableaux, machines, comptoir, croupier, borne d'arcade.
// Ne connaît ni l'API ni l'interface : elle émet des actions et expose des effets.
import * as THREE from 'three';
import type { NomJeu, Souvenir } from '@musee/shared';
import { RARETE_COULEUR, etat } from '../etat.ts';
import { Lumieres, chapelet } from './Lumieres.ts';

export type ActionScene =
  | { type: 'jeu'; jeu: NomJeu }
  | { type: 'caisses' }
  | { type: 'souvenir'; id: string }
  | { type: 'croupier' }
  | { type: 'arcade' };

interface Tableau { groupe: THREE.Group; cadre: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>; toile: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; s: Souvenir; obtenu: boolean }
interface Gerbe { points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; vit: THREE.Vector3[]; vie: number }

/** Segments de la roue, identiques à ceux du serveur (RoueDeLaFortune). */
const SEGMENTS_ROUE = [0, 5, 0, 1.5, 0, 0.5, 2, 0, 1.5, 0, 3, 0, 0.5, 0, 2, 1.5, 0, 0, 0, 0];

const OR = 0xc9a24b;
const IVOIRE = 0xf4eee0;
const SERIF = '"Didot", "Bodoni 72", "DejaVu Serif", Georgia, serif';

const metal = (couleur = OR) => new THREE.MeshStandardMaterial({ color: couleur, metalness: 0.55, roughness: 0.3, emissive: couleur, emissiveIntensity: 0.12 });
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

/** Enseigne : plaque sombre à liseré doré. */
function etiquette(texte: string, taille = 1): THREE.Sprite {
  const largeur = texte.length > 14 ? 1024 : 512;
  const milieu = largeur / 2;
  const map = peinture(largeur, 128, (g) => {
    g.font = `bold 52px ${SERIF}`;
    const l = Math.min(largeur - 12, g.measureText(texte).width + 70);
    g.fillStyle = '#14100e';
    g.fillRect(milieu - l / 2, 22, l, 84);
    g.strokeStyle = '#c9a24b';
    g.lineWidth = 4;
    g.strokeRect(milieu - l / 2 + 6, 28, l - 12, 72);
    g.fillStyle = '#ecd9a0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texte, milieu, 67, l - 30);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true }));
  s.scale.set((largeur / 128) * taille, taille, 1);
  return s;
}

/** Disque à secteurs (roulette, roue de la fortune). */
function disque(secteurs: { couleur: string; texte: string; encre: string }[]): THREE.CanvasTexture {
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
      g.font = `bold ${secteurs.length > 25 ? 20 : 28}px ${SERIF}`;
      g.textAlign = 'center';
      g.fillText(s.texte, 0, -200);
      g.restore();
    });
    for (const [rayon, couleur] of [[244, '#c9a24b'], [150, '#c9a24b']] as const) {
      g.beginPath();
      g.arc(256, 256, rayon, 0, Math.PI * 2);
      g.strokeStyle = couleur;
      g.lineWidth = 12;
      g.stroke();
    }
    g.beginPath();
    g.arc(256, 256, 70, 0, Math.PI * 2);
    g.fillStyle = '#c9a24b';
    g.fill();
  });
}

export class MuseeScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  private readonly cible = new THREE.Vector3(0, 3.6, -4);
  private readonly lumieres: THREE.PointLight[] = [];
  private readonly decor = new Lumieres(this.scene);
  private readonly cliquables: THREE.Object3D[] = [];
  private readonly tableaux = new Map<string, Tableau>();
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly gerbes: Gerbe[] = [];
  private readonly facades = new Map<NomJeu, THREE.Mesh>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly horloge = new THREE.Timer();
  readonly roue: THREE.Mesh;
  private readonly caisse: THREE.Mesh;
  private readonly croupier: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly surAction: (a: ActionScene) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.background = new THREE.Color(0x0c0a09);
    this.scene.fog = new THREE.Fog(0x0c0a09, 16, 36);
    this.camera.position.set(0, 3.2, 9);
    this.eclairer();
    this.construireSalle();
    this.construireMachines();
    this.roue = this.construireRoue();
    this.caisse = this.construireComptoir();
    this.croupier = this.construireCroupier();
    this.construireArcade();
    this.illuminer();
    this.ecouter();
    this.redimensionner();
    addEventListener('resize', () => this.redimensionner());
    this.renderer.setAnimationLoop(() => this.image());
  }

  // ---------- Construction ----------

  private eclairer(): void {
    this.scene.add(new THREE.AmbientLight(0xfff1dc, 1.1));
    const l1 = new THREE.PointLight(0xffd9a0, 60, 32);
    l1.position.set(0, 8, 3);
    const l2 = new THREE.PointLight(0xffe6c4, 35, 28);
    l2.position.set(-7, 5, 4);
    const l3 = new THREE.PointLight(0xffe6c4, 35, 28);
    l3.position.set(7, 5, 4);
    this.lumieres.push(l1, l2, l3);
    this.scene.add(l1, l2, l3);
  }

  private construireSalle(): void {
    // Moquette de casino : bordeaux à losanges dorés.
    const moquette = peinture(256, 256, (g) => {
      g.fillStyle = '#2b0b12';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#7d5f2a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(128, 0); g.lineTo(256, 128); g.lineTo(128, 256); g.lineTo(0, 128); g.closePath();
      g.stroke();
      g.fillStyle = '#8f6d31';
      for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]] as const) {
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill();
      }
    });
    moquette.wrapS = moquette.wrapT = THREE.RepeatWrapping;
    moquette.repeat.set(16, 16);
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshStandardMaterial({ map: moquette, roughness: 0.95 }));
    sol.rotation.x = -Math.PI / 2;
    // Mur tendu de velours, lambris et moulures en laiton.
    const velours = peinture(512, 64, (g) => {
      for (let x = 0; x < 512; x++) {
        g.fillStyle = `hsl(348 58% ${9 + 5 * Math.sin((x / 512) * Math.PI * 26)}%)`;
        g.fillRect(x, 0, 1, 64);
      }
    });
    const mur = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshStandardMaterial({ map: velours, roughness: 1 }));
    mur.position.set(0, 7, -8.1);
    const lambris = new THREE.Mesh(new THREE.BoxGeometry(30, 2.4, 0.2), mat(0x1c100c, 0.5));
    lambris.position.set(0, 1.2, -8);
    this.scene.add(sol, mur, lambris);
    for (const y of [2.45, 10.85]) {
      const moulure = new THREE.Mesh(new THREE.BoxGeometry(30, 0.09, 0.25), metal());
      moulure.position.set(0, y, -7.9);
      this.scene.add(moulure);
    }
    for (const x of [-11, 11]) {
      const colonne = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 14, 20), metal(0x8d6f34));
      colonne.position.set(x, 7, -7.4);
      this.scene.add(colonne);
    }
  }

  /** Bling-bling : enseigne, guirlandes, lustres, projecteurs, paillettes. */
  private illuminer(): void {
    const d = this.decor;
    d.guirlande(chapelet([[-10.2, 2.65, -7.7], [-10.2, 10.65, -7.7], [10.2, 10.65, -7.7], [10.2, 2.65, -7.7], [-10.2, 2.65, -7.7]], 0.46), 0.085);
    // Machines : contour lumineux de la façade.
    for (const x of [-6, -2.7, 2.7, 6]) {
      d.guirlande(chapelet([[x - 0.84, 0.2, 1.1], [x - 0.84, 2.42, 1.1], [x + 0.84, 2.42, 1.1], [x + 0.84, 0.2, 1.1]], 0.2), 0.04);
    }
    // Comptoir des caisses et allée qui y mène.
    d.guirlande(chapelet([[-1.58, 0.1, 4.68], [-1.58, 1.04, 4.68], [1.58, 1.04, 4.68], [1.58, 0.1, 4.68]], 0.2), 0.035);
    for (const x of [-2.5, 2.5]) d.guirlande(chapelet([[x * 1.6, 0.05, 1.6], [x, 0.05, 7.5]], 0.55), 0.05);
    // Colonnes.
    for (const x of [-11, 11]) d.guirlande(chapelet([[x, 0.3, -7], [x, 12.8, -7]], 0.5), 0.07);
    // Lustres : anneaux d'ampoules superposés.
    for (const x of [-8.2, 8.2]) {
      for (const [rayon, y] of [[1.1, 11.6], [0.75, 12.1], [0.4, 12.5]] as const) {
        const anneau = Array.from({ length: Math.round(rayon * 16) }, (_, i, ) => {
          const a = (i / Math.round(rayon * 16)) * Math.PI * 2;
          return [x + Math.cos(a) * rayon, y, -5.5 + Math.sin(a) * rayon] as [number, number, number];
        });
        d.guirlande(anneau, 0.07);
      }
    }
    // Enseigne au-dessus du mur.
    const enseigne = etiquette('★ JACKPOT DES SOUVENIRS ★', 1.15);
    enseigne.position.set(0, 11.65, -7.4);
    (enseigne.material as THREE.SpriteMaterial).fog = false;
    this.scene.add(enseigne);
    d.guirlande(chapelet([[-4.4, 11.08, -7.3], [-4.4, 12.22, -7.3], [4.4, 12.22, -7.3], [4.4, 11.08, -7.3], [-4.4, 11.08, -7.3]], 0.3), 0.06);
    for (const [x, couleur] of [[-7.5, 0xffd070], [-2.5, 0xff6a7a], [2.5, 0x7ab8ff], [7.5, 0xffd070]] as const) d.faisceau(x, couleur);
    d.semerPaillettes(240);
  }

  /** Grand gain : les lumières s'emballent et l'or pleut. */
  feter(): void {
    this.decor.feter();
    for (const x of [-6, -3, 0, 3, 6]) this.gerbe(new THREE.Vector3(x, 5.5, 0), 0xffd36a, 60);
  }

  private rendreCliquable(objet: THREE.Object3D, action: ActionScene): void {
    objet.traverse((o) => { o.userData.action = action; });
    this.cliquables.push(objet);
  }

  private construireMachines(): void {
    const liste: [NomJeu, string, number][] = [['roulette', 'Roulette', -6], ['roue', 'Roue', -2.7], ['machine', 'Machine', 2.7], ['grattage', 'Grattage', 6]];
    for (const [jeu, nom, x] of liste) {
      const g = new THREE.Group();
      g.position.set(x, 0, 0.5);
      const socle = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 1.15), metal());
      socle.position.y = 0.07;
      const corps = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1), mat(jeu === 'machine' ? 0x4a0f1c : 0x1d1410, 0.35));
      corps.position.y = 1.24;
      const corniche = socle.clone();
      corniche.position.y = 2.4;
      const facade = this.facade(jeu);
      facade.position.set(0, 1.55, 0.53);
      facade.visible = jeu !== 'roue'; // la roue a son propre disque
      const pupitre = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.35), mat(0x0f3b2c, 0.9));
      pupitre.position.set(0, 0.8, 0.62);
      const label = etiquette(nom, 0.55);
      label.position.set(0, 2.75, 0.2);
      g.add(socle, corps, corniche, facade, pupitre, label);
      this.scene.add(g);
      this.facades.set(jeu, facade);
      this.rendreCliquable(g, { type: 'jeu', jeu });
    }
  }

  /** Ce que montre la face avant de chaque jeu. */
  private facade(jeu: NomJeu): THREE.Mesh {
    if (jeu === 'roulette' || jeu === 'roue') {
      const cases = Array.from({ length: 37 }, (_, i) => ({ couleur: i === 0 ? '#1c7a4c' : i % 2 ? '#9e1f2d' : '#16110f', texte: String(i), encre: '#f4eee0' }));
      return new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), new THREE.MeshBasicMaterial({ map: disque(cases) }));
    }
    const map = peinture(512, 384, (g) => {
      g.fillStyle = '#c9a24b';
      g.fillRect(0, 0, 512, 384);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (jeu === 'machine') {
        for (let i = 0; i < 3; i++) {
          g.fillStyle = '#f4eee0';
          g.fillRect(22 + i * 160, 40, 148, 304);
          g.fillStyle = '#9e1f2d';
          g.font = `bold 150px ${SERIF}`;
          g.fillText('7', 96 + i * 160, 196);
        }
      } else {
        g.fillStyle = '#0f3b2c';
        g.fillRect(16, 16, 480, 352);
        for (let i = 0; i < 9; i++) {
          g.fillStyle = i === 4 ? '#ecd9a0' : '#8f949b';
          g.fillRect(70 + (i % 3) * 132, 60 + Math.floor(i / 3) * 96, 108, 74);
        }
        g.fillStyle = '#14100e';
        g.font = `bold 52px ${SERIF}`;
        g.fillText('★', 256, 194);
      }
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ map }));
  }

  private construireRoue(): THREE.Mesh {
    const secteurs = SEGMENTS_ROUE.map((m, i) => ({
      couleur: m === 0 ? '#16110f' : m >= 3 ? '#d9a932' : i % 2 ? '#9e1f2d' : '#f4eee0',
      texte: m === 0 ? '✕' : `x${m}`,
      encre: m === 0 ? '#8d8478' : m >= 3 || i % 2 === 0 ? '#16110f' : '#f4eee0',
    }));
    // L'animation suppose le premier secteur en haut, comme sur le serveur.
    const roue = new THREE.Mesh(new THREE.CircleGeometry(0.68, 48), new THREE.MeshBasicMaterial({ map: disque(secteurs) }));
    roue.position.set(-2.7, 1.55, 1.07);
    const aiguille = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 12), metal(IVOIRE));
    aiguille.position.set(-2.7, 2.28, 1.12);
    aiguille.rotation.z = Math.PI;
    this.scene.add(roue, aiguille);
    return roue;
  }

  private construireComptoir(): THREE.Mesh {
    const comptoir = new THREE.Group();
    const bloc = new THREE.Mesh(new THREE.BoxGeometry(3, 1.05, 1.2), mat(0x2a160f, 0.4));
    bloc.position.y = 0.52;
    const tapis = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 1.3), mat(0x14523c, 0.95));
    tapis.position.y = 1.1;
    const filet = new THREE.Mesh(new THREE.BoxGeometry(3.14, 0.06, 1.34), metal());
    filet.position.y = 1.03;
    const coffret = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.55, 0.6), mat(0x5a1522, 0.35));
    for (const x of [-0.24, 0.24]) {
      const ferrure = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.63), metal());
      ferrure.position.x = x;
      coffret.add(ferrure);
    }
    coffret.position.y = 1.52;
    // Piles de jetons.
    for (const [x, hauteur, couleur] of [[-1.15, 7, 0x9e1f2d], [-0.85, 4, 0x1c3f7a], [0.9, 5, 0x16110f], [1.2, 8, 0x1c7a4c]] as const) {
      for (let i = 0; i < hauteur; i++) {
        const jeton = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24), mat(i % 3 === 2 ? IVOIRE : couleur, 0.4));
        jeton.position.set(x, 1.18 + i * 0.045, 0.3);
        comptoir.add(jeton);
      }
    }
    const label = etiquette('Caisses', 0.6);
    label.position.y = 2.35;
    comptoir.add(bloc, tapis, filet, coffret, label);
    comptoir.position.set(0, 0, 4);
    this.scene.add(comptoir);
    this.rendreCliquable(comptoir, { type: 'caisses' });
    return coffret;
  }

  private construireCroupier() {
    const croupier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.48, 1.7, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xecd9a0, emissive: 0xc9a24b, emissiveIntensity: 0.5, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    croupier.position.set(3.6, 1.05, 2);
    const tete = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 16), croupier.material);
    tete.position.y = 1.15;
    const noeud = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), mat(0x9e1f2d, 0.4));
    noeud.scale.set(1.7, 0.8, 0.6);
    noeud.position.set(0, 0.8, 0.3);
    croupier.add(tete, noeud);
    this.scene.add(croupier);
    this.rendreCliquable(croupier, { type: 'croupier' });
    return croupier;
  }

  private construireArcade(): void {
    const borne = new THREE.Group();
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.9), mat(0x1d1410, 0.35));
    caisson.position.y = 1.1;
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({ color: 0x14523c }));
    ecran.position.set(0, 1.55, 0.46);
    const filet = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8), metal());
    filet.position.set(0, 1.55, 0.455);
    const label = etiquette('Arcade', 0.5);
    label.position.y = 2.55;
    borne.add(caisson, filet, ecran, label);
    borne.position.set(3.4, 0, 5.2);
    borne.scale.setScalar(0.65);
    borne.rotation.y = -0.35;
    this.scene.add(borne);
    this.rendreCliquable(borne, { type: 'arcade' });
  }

  // ---------- Tableaux du musée ----------

  creerTableaux(catalogue: readonly Souvenir[]): void {
    catalogue.forEach((s, i) => {
      const groupe = new THREE.Group();
      groupe.position.set(-9 + (i % 10) * 2, 9.7 - Math.floor(i / 10) * 1.96, -7.9);
      const cadre = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.74, 0.08), new THREE.MeshStandardMaterial({ color: 0x6b5530, metalness: 0.55, roughness: 0.35 }));
      const toile = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshBasicMaterial({ map: this.textureTableau(s, false) }));
      toile.position.z = 0.05;
      groupe.add(cadre, toile);
      this.scene.add(groupe);
      this.tableaux.set(s.id, { groupe, cadre, toile, s, obtenu: false });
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
      // Le cadre et sa lumière dépendent de la rareté.
      const couleur = obtenu ? RARETE_COULEUR[t.s.rarete] : 0x6b5530;
      t.cadre.material.color.setHex(couleur);
      t.cadre.material.emissive.setHex(obtenu && t.s.rarete !== 'commun' ? couleur : 0x000000);
      t.cadre.material.emissiveIntensity = t.s.rarete === 'legendaire' ? 0.7 : 0.3;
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
      if (t?.obtenu) {
        this.peindre(t, true);
      }
    };
    img.src = `/${s.image}`;
  }

  private textureTableau(s: Souvenir, obtenu: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const g = c.getContext('2d')!;
    g.fillStyle = obtenu ? '#14100e' : '#1d1412';
    g.fillRect(0, 0, 256, 320);
    g.textAlign = 'center';
    g.fillStyle = obtenu ? '#f4eee0' : '#6b5530';
    const img = this.images.get(s.id);
    if (!obtenu) {
      g.font = `bold 140px ${SERIF}`;
      g.fillText('?', 128, 200);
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
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  // ---------- Effets exposés à l'interface ----------

  positionTableau(id: string): THREE.Vector3 | null {
    return this.tableaux.get(id)?.groupe.position.clone().add(new THREE.Vector3(0, 0, 0.3)) ?? null;
  }

  positionJeu(jeu: NomJeu): THREE.Vector3 {
    const objet = jeu === 'roue' ? this.roue : this.facades.get(jeu)!;
    return objet.getWorldPosition(new THREE.Vector3());
  }

  readonly positionComptoir = new THREE.Vector3(0, 1.6, 4);

  /** Anime la face d'un jeu : la roulette tourne, les autres frémissent. */
  secouerMachine(jeu: NomJeu, angle: number): void {
    const face = this.facades.get(jeu);
    if (!face) return;
    if (jeu === 'roulette') face.rotation.z += angle;
    else face.rotation.z = face.rotation.z > 0 ? -0.04 : 0.04;
  }

  /** Gerbe de particules à une position donnée. */
  gerbe(position: THREE.Vector3, couleur = 0xe3c577, nombre = 120): void {
    if (etat.calme) return;
    const pos = new Float32Array(nombre * 3);
    const vit: THREE.Vector3[] = [];
    for (let i = 0; i < nombre; i++) {
      pos.set([position.x, position.y, position.z], i * 3);
      vit.push(new THREE.Vector3((Math.random() - 0.5) * 0.25, Math.random() * 0.25, (Math.random() - 0.5) * 0.25));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: couleur, size: 0.12, transparent: true, opacity: 1 }));
    this.scene.add(points);
    this.gerbes.push({ points, vit, vie: 70 });
  }

  gerbesSurTousLesTableaux(): void {
    for (const t of this.tableaux.values()) this.gerbe(t.groupe.position.clone().add(new THREE.Vector3(0, 0, 0.4)), RARETE_COULEUR[t.s.rarete], 40);
  }

  /** Intensité des lumières (0 à 1), pour éteindre le musée en cas de défaite. */
  lumiere(niveau: number): void {
    for (const [i, l] of this.lumieres.entries()) l.intensity = (i === 0 ? 60 : 35) * niveau;
  }

  // ---------- Boucle et interaction ----------

  private image(): void {
    this.horloge.update();
    const t = this.horloge.getElapsed();
    this.camera.lookAt(this.cible);
    if (!etat.calme) {
      this.caisse.rotation.y = Math.sin(t * 0.7) * 0.35;
      this.croupier.material.opacity = 0.42 + Math.sin(t * 2) * 0.06;
      const roulette = this.facades.get('roulette');
      if (roulette) roulette.rotation.z += 0.004;
    }
    this.decor.animer(t, etat.calme);
    this.majGerbes();
    this.renderer.render(this.scene, this.camera);
  }

  private majGerbes(): void {
    for (const g of this.gerbes) {
      const pos = g.points.geometry.attributes.position as THREE.BufferAttribute;
      g.vit.forEach((v, i) => {
        v.y -= 0.006;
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
    return (this.raycaster.intersectObjects(this.cliquables, true)[0]?.object.userData.action as ActionScene | undefined) ?? null;
  }

  private ecouter(): void {
    this.canvas.addEventListener('pointermove', (e) => {
      this.canvas.classList.toggle('survol', Boolean(this.viser(e)));
      this.camera.position.x = (e.clientX / innerWidth - 0.5) * 1.2; // léger parallaxe
    });
    this.canvas.addEventListener('click', (e) => {
      const a = this.viser(e);
      if (a) this.surAction(a);
    });
  }

  private redimensionner(): void {
    this.renderer.setSize(innerWidth, innerHeight, false);
    const aspect = innerWidth / innerHeight;
    this.camera.aspect = aspect;
    // En portrait : champ plus large et caméra reculée pour garder les machines visibles.
    const recul = Math.max(0, 1 - aspect) * 16;
    this.camera.fov = aspect < 1 ? 75 : 60;
    this.camera.position.z = 9 + recul;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = 16 + recul;
      this.scene.fog.far = 36 + recul;
    }
    this.camera.updateProjectionMatrix();
  }
}
