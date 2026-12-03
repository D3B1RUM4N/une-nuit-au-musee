// Tout ce qui brille : guirlandes d'ampoules, faisceaux, paillettes. Purement décoratif.
// Chenillard limité à moins de 3 changements par seconde (confort et photosensibilité).
import * as THREE from 'three';

type Point = [number, number, number];

const PAS_PAR_SECONDE = 2.4;
const DUREE_FETE = 3.5;

function halo(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, '#ffffff');
  d.addColorStop(0.25, '#ffffffaa');
  d.addColorStop(1, '#ffffff00');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Points régulièrement espacés le long d'une ligne brisée. */
export function chapelet(sommets: Point[], espacement: number): Point[] {
  const points: Point[] = [];
  for (let i = 1; i < sommets.length; i++) {
    const a = new THREE.Vector3(...sommets[i - 1]!);
    const b = new THREE.Vector3(...sommets[i]!);
    const n = Math.max(1, Math.round(a.distanceTo(b) / espacement));
    for (let k = 0; k < n; k++) points.push(a.clone().lerp(b, k / n).toArray());
  }
  return points;
}

interface Phase { ampoules: THREE.MeshBasicMaterial; halos: THREE.PointsMaterial; teinte: THREE.Color }

export class Lumieres {
  private readonly texture = halo();
  private readonly faisceaux: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly paillettes: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>[] = [];
  private finFete = 0;
  private temps = 0;

  constructor(private readonly scene: THREE.Scene) {}

  /** Guirlande : une ampoule sur trois s'allume à tour de rôle. */
  guirlande(points: Point[], rayon = 0.075, parent: THREE.Object3D = this.scene): void {
    for (const phase of this.phases) {
      const siens = points.filter((_, i) => i % 3 === this.phases.indexOf(phase));
      if (!siens.length) continue;
      const ampoules = new THREE.InstancedMesh(new THREE.SphereGeometry(rayon, 10, 8), phase.ampoules, siens.length);
      const m = new THREE.Matrix4();
      siens.forEach((p, i) => ampoules.setMatrixAt(i, m.makeTranslation(...p)));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(siens.flat(), 3));
      const aura = new THREE.Points(geo, phase.halos);
      // Les lumières ne doivent jamais intercepter un clic.
      ampoules.raycast = () => {};
      aura.raycast = () => {};
      parent.add(ampoules, aura);
    }
  }

  private readonly phases: Phase[] = [0xffe7a8, 0xffc457, 0xfff6dc].map((couleur) => ({
    ampoules: new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false, fog: false }),
    halos: new THREE.PointsMaterial({ color: couleur, size: 0.55, map: this.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    teinte: new THREE.Color(couleur),
  }));

  /** Faisceau de projecteur qui balaie la salle depuis le plafond. */
  faisceau(x: number, couleur: number): void {
    const geo = new THREE.ConeGeometry(1.5, 13, 32, 1, true);
    geo.translate(0, -6.5, 0); // pivot au sommet
    const cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    cone.position.set(x, 13, -4);
    cone.raycast = () => {};
    this.faisceaux.push(cone);
    this.scene.add(cone);
  }

  semerPaillettes(nombre: number): void {
    for (let groupe = 0; groupe < 3; groupe++) {
      const pos: number[] = [];
      for (let i = 0; i < nombre / 3; i++) pos.push((Math.random() - 0.5) * 22, 0.5 + Math.random() * 11, -7 + Math.random() * 11);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffe9b0, size: 0.16, map: this.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      points.raycast = () => {};
      this.paillettes.push(points);
      this.scene.add(points);
    }
  }

  /** Après un gain : tout s'emballe quelques secondes. */
  feter(): void {
    this.finFete = this.temps + DUREE_FETE;
  }

  animer(temps: number, calme: boolean): void {
    this.temps = temps;
    const fete = !calme && temps < this.finFete;
    const actif = Math.floor(temps * PAS_PAR_SECONDE) % 3;
    this.phases.forEach((p, i) => {
      // En mode calme : lumière fixe et douce.
      const force = calme ? 0.65 : fete || i === actif ? 1 : 0.45;
      p.ampoules.color.copy(p.teinte).multiplyScalar(force);
      p.halos.opacity = calme ? 0.2 : fete ? 0.95 : i === actif ? 0.8 : 0.2;
    });
    this.faisceaux.forEach((f, i) => {
      f.visible = !calme;
      f.rotation.z = Math.sin(temps * (fete ? 1.4 : 0.45) + i * 1.7) * 0.42;
      f.material.opacity = fete ? 0.15 : 0.07;
    });
    this.paillettes.forEach((p, i) => {
      p.visible = !calme;
      p.material.opacity = 0.35 + 0.45 * Math.sin(temps * 1.6 + i * 2.1) ** 2;
      p.material.size = fete ? 0.34 : 0.16;
      p.position.y = Math.sin(temps * 0.25 + i * 2) * 0.35;
    });
  }
}
