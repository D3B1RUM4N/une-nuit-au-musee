// Scène 3D du musée : tableaux, machines, comptoir, croupier, borne d'arcade.
// Ne connaît ni l'API ni l'interface : elle émet des actions et expose des effets.
import * as THREE from 'three';
import type { NomJeu, Souvenir } from '@musee/shared';
import { RARETE_COULEUR, etat } from '../etat.ts';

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

function etiquette(texte: string, couleur = '#ff2bd6', taille = 1): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.font = 'bold 56px system-ui';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = couleur;
  g.shadowBlur = 18;
  g.fillStyle = couleur;
  g.fillText(texte, 256, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  s.scale.set(4 * taille, taille, 1);
  return s;
}

export class MuseeScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  private readonly cible = new THREE.Vector3(0, 2.6, -4);
  private readonly lumieres: THREE.PointLight[] = [];
  private readonly cliquables: THREE.Object3D[] = [];
  private readonly tableaux = new Map<string, Tableau>();
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly gerbes: Gerbe[] = [];
  private readonly anneaux = new Map<NomJeu, THREE.Mesh>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly horloge = new THREE.Timer();
  readonly roue: THREE.Mesh;
  private readonly caisse: THREE.Mesh;
  private readonly croupier: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly surAction: (a: ActionScene) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.background = new THREE.Color(0x07060d);
    this.scene.fog = new THREE.Fog(0x07060d, 14, 30);
    this.camera.position.set(0, 3.2, 9);
    this.eclairer();
    this.construireSalle();
    this.construireMachines();
    this.roue = this.construireRoue();
    this.caisse = this.construireComptoir();
    this.croupier = this.construireCroupier();
    this.construireArcade();
    this.ecouter();
    this.redimensionner();
    addEventListener('resize', () => this.redimensionner());
    this.renderer.setAnimationLoop(() => this.image());
  }

  // ---------- Construction ----------

  private eclairer(): void {
    this.scene.add(new THREE.AmbientLight(0x6655aa, 0.7));
    const l1 = new THREE.PointLight(0xff2bd6, 40, 30);
    l1.position.set(0, 7, 2);
    const l2 = new THREE.PointLight(0x22e6ff, 30, 30);
    l2.position.set(-6, 4, 4);
    this.lumieres.push(l1, l2);
    this.scene.add(l1, l2);
  }

  private construireSalle(): void {
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x120c22, metalness: 0.6, roughness: 0.35 }));
    sol.rotation.x = -Math.PI / 2;
    const mur = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), new THREE.MeshStandardMaterial({ color: 0x1a1230 }));
    mur.position.set(0, 5, -8);
    this.scene.add(sol, mur);
  }

  private rendreCliquable(objet: THREE.Object3D, action: ActionScene): void {
    objet.traverse((o) => { o.userData.action = action; });
    this.cliquables.push(objet);
  }

  private construireMachines(): void {
    const liste: [NomJeu, string, number][] = [['roulette', 'ROULETTE', -6], ['roue', 'ROUE', -2.2], ['machine', 'MACHINE', 2.2], ['grattage', 'GRATTAGE', 6]];
    for (const [jeu, nom, x] of liste) {
      const g = new THREE.Group();
      g.position.set(x, 0, 0.5);
      const corps = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1), new THREE.MeshStandardMaterial({ color: 0x241338, metalness: 0.5, roughness: 0.4 }));
      corps.position.y = 1.2;
      const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 12, 40), new THREE.MeshStandardMaterial({ color: 0xff2bd6, emissive: 0xff2bd6, emissiveIntensity: 1.5 }));
      anneau.position.set(0, 1.7, 0.55);
      anneau.visible = jeu !== 'roue'; // la roue a son propre disque
      const label = etiquette(nom, '#22e6ff', 0.55);
      label.position.set(0, 2.85, 0);
      g.add(corps, anneau, label);
      this.scene.add(g);
      this.anneaux.set(jeu, anneau);
      this.rendreCliquable(g, { type: 'jeu', jeu });
    }
  }

  private construireRoue(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    const n = SEGMENTS_ROUE.length;
    SEGMENTS_ROUE.forEach((m, i) => {
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n;
      g.beginPath();
      g.moveTo(256, 256);
      g.arc(256, 256, 250, a0, a0 + (Math.PI * 2) / n);
      g.closePath();
      g.fillStyle = m === 0 ? '#1b1b25' : m >= 3 ? '#ffb300' : i % 2 ? '#ff2bd6' : '#22e6ff';
      g.fill();
      g.save();
      g.translate(256, 256);
      g.rotate(a0 + Math.PI / n + Math.PI / 2);
      g.fillStyle = m === 0 ? '#777' : '#000';
      g.font = 'bold 30px system-ui';
      g.textAlign = 'center';
      g.fillText(m === 0 ? '✗' : `x${m}`, 0, -190);
      g.restore();
    });
    const roue = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
    roue.position.set(-2.2, 1.7, 1.07);
    const aiguille = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    aiguille.position.set(-2.2, 2.38, 1.1);
    aiguille.rotation.z = Math.PI;
    this.scene.add(roue, aiguille);
    return roue;
  }

  private construireComptoir(): THREE.Mesh {
    const comptoir = new THREE.Group();
    const bloc = new THREE.Mesh(new THREE.BoxGeometry(3, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x3a2a08, emissive: 0x332200 }));
    bloc.position.y = 0.55;
    const caisse = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0xffc83d, emissive: 0xffa000, emissiveIntensity: 0.8 }));
    caisse.position.y = 1.5;
    const label = etiquette('CAISSES', '#ffc83d', 0.6);
    label.position.y = 2.5;
    comptoir.add(bloc, caisse, label);
    comptoir.position.set(0, 0, 4);
    this.scene.add(comptoir);
    this.rendreCliquable(comptoir, { type: 'caisses' });
    return caisse;
  }

  private construireCroupier() {
    const croupier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.5, 2.2, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x22e6ff, emissive: 0x22e6ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    croupier.position.set(4.1, 1.3, 1.4);
    this.scene.add(croupier);
    this.rendreCliquable(croupier, { type: 'croupier' });
    return croupier;
  }

  private construireArcade(): void {
    const borne = new THREE.Group();
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.9), new THREE.MeshStandardMaterial({ color: 0x0d2a33, emissive: 0x062026 }));
    caisson.position.y = 1.1;
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshStandardMaterial({ color: 0x22e6ff, emissive: 0x22e6ff, emissiveIntensity: 0.9 }));
    ecran.position.set(0, 1.55, 0.46);
    const label = etiquette('ARCADE', '#22e6ff', 0.45);
    label.position.y = 2.55;
    borne.add(caisson, ecran, label);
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
      groupe.position.set(-9 + (i % 10) * 2, 8 - Math.floor(i / 10) * 2.1, -7.9);
      const cadre = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 0.08), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x000000 }));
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
      const couleur = obtenu ? RARETE_COULEUR[t.s.rarete] : 0x333333;
      t.cadre.material.color.setHex(couleur);
      t.cadre.material.emissive.setHex(obtenu && t.s.rarete !== 'commun' ? couleur : 0x000000);
      t.cadre.material.emissiveIntensity = t.s.rarete === 'legendaire' ? 1.2 : 0.5;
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
    g.fillStyle = obtenu ? '#10162a' : '#1b1b1f';
    g.fillRect(0, 0, 256, 320);
    g.textAlign = 'center';
    g.fillStyle = obtenu ? '#fff' : '#555';
    const img = this.images.get(s.id);
    if (!obtenu) {
      g.font = 'bold 140px system-ui';
      g.fillText('?', 128, 200);
    } else if (img) {
      const ratio = Math.max(256 / img.width, 250 / img.height);
      g.drawImage(img, (256 - img.width * ratio) / 2, (250 - img.height * ratio) / 2, img.width * ratio, img.height * ratio);
      g.fillStyle = '#000c';
      g.fillRect(0, 250, 256, 70);
      g.fillStyle = '#fff';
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
    return new THREE.CanvasTexture(c);
  }

  // ---------- Effets exposés à l'interface ----------

  positionTableau(id: string): THREE.Vector3 | null {
    return this.tableaux.get(id)?.groupe.position.clone().add(new THREE.Vector3(0, 0, 0.3)) ?? null;
  }

  positionJeu(jeu: NomJeu): THREE.Vector3 {
    const objet = jeu === 'roue' ? this.roue : this.anneaux.get(jeu)!;
    return objet.getWorldPosition(new THREE.Vector3());
  }

  readonly positionComptoir = new THREE.Vector3(0, 1.6, 4);

  /** Fait tourner l'anneau lumineux d'une machine (pendant une animation). */
  secouerMachine(jeu: NomJeu, angle: number): void {
    const a = this.anneaux.get(jeu);
    if (a) a.rotation.z += angle;
  }

  /** Gerbe de particules à une position donnée. */
  gerbe(position: THREE.Vector3, couleur = 0xffb300, nombre = 120): void {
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
    const [a, b] = this.lumieres;
    if (a) a.intensity = 40 * niveau;
    if (b) b.intensity = 30 * niveau;
  }

  // ---------- Boucle et interaction ----------

  private image(): void {
    this.horloge.update();
    const t = this.horloge.getElapsed();
    this.camera.lookAt(this.cible);
    if (!etat.calme) {
      this.caisse.rotation.y = t * 0.8;
      this.croupier.material.opacity = 0.3 + Math.sin(t * 3) * 0.08;
      for (const a of this.anneaux.values()) a.rotation.z = t * 0.6;
    }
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
      this.scene.fog.near = 14 + recul;
      this.scene.fog.far = 30 + recul;
    }
    this.camera.updateProjectionMatrix();
  }
}
