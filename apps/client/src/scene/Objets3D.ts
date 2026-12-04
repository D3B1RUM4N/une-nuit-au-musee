// Objets 3D des souvenirs épiques et légendaires : à la place d'un tableau plat, ils
// tournent sur un socle dans le musée, dans la fiche et à l'ouverture des caisses.
// Tout est construit avec des formes simples de Three.js (aucun modèle téléchargé).
// Chaque objet tient dans une hauteur de 1, posé sur y = 0 et centré.
import * as THREE from 'three';

/** Matériau standard, avec une légère lueur propre pour rester lisible dans la pénombre. */
const mat = (couleur: number, rugosite = 0.5, metal = 0.1, lueur = 0.12) =>
  new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite, metalness: metal, emissive: couleur, emissiveIntensity: lueur });
const OR = () => mat(0xd9a932, 0.25, 0.85, 0.2);
const verre = (couleur = 0xdff2ff, opacite = 0.35) =>
  new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.05, metalness: 0, transparent: true, opacity: opacite, emissive: couleur, emissiveIntensity: 0.1, depthWrite: false });
const lumineux = (couleur: number, intensite = 1.5) => new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: intensite, roughness: 0.4 });

function maille(geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Texture dessinée sur un canvas (écran, gravure, continents). */
function texture(l: number, h: number, dessiner: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = l;
  canvas.height = h;
  dessiner(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

type Fabrique = () => THREE.Group;

const OBJETS: Record<string, Fabrique> = {
  // Fusée lunaire : étage central orange, deux propulseurs blancs, capsule au sommet.
  'souvenir-2026-artemis-ii': () => {
    const g = new THREE.Group();
    const blanc = mat(0xf2f2f2, 0.4);
    g.add(maille(new THREE.CylinderGeometry(0.09, 0.09, 0.78, 24), mat(0xe0782f, 0.55), 0, 0.45, 0));
    g.add(maille(new THREE.CylinderGeometry(0.06, 0.09, 0.1, 24), blanc, 0, 0.89, 0));
    g.add(maille(new THREE.ConeGeometry(0.06, 0.12, 24), mat(0xc0c6ce, 0.3, 0.6), 0, 1.0, 0));
    for (const x of [-0.14, 0.14]) {
      g.add(maille(new THREE.CylinderGeometry(0.045, 0.045, 0.66, 18), blanc, x, 0.39, 0));
      g.add(maille(new THREE.ConeGeometry(0.045, 0.1, 18), blanc, x, 0.77, 0));
      g.add(maille(new THREE.CylinderGeometry(0.03, 0.05, 0.06, 12), mat(0x555555, 0.4, 0.6), x, 0.03, 0));
    }
    g.add(maille(new THREE.ConeGeometry(0.07, 0.12, 16, 1, true), lumineux(0xffc04a, 2.2), 0, -0.02, 0).rotateX(Math.PI));
    return g;
  },
  // Robot danseur : il lève les bras en rythme (userData.anime).
  'souvenir-2031-robot-danseur-trend': () => {
    const g = new THREE.Group();
    const gris = mat(0xc9d1da, 0.35, 0.5);
    const fonce = mat(0x8e9aa8, 0.4, 0.5);
    g.add(maille(new THREE.BoxGeometry(0.34, 0.26, 0.26), gris, 0, 0.84, 0));
    g.add(maille(new THREE.BoxGeometry(0.26, 0.13, 0.02), mat(0x1d2a3a, 0.3), 0, 0.85, 0.135));
    for (const x of [-0.06, 0.06]) g.add(maille(new THREE.SphereGeometry(0.025, 12, 8), lumineux(0x5fe0ff, 2), x, 0.86, 0.15));
    g.add(maille(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), fonce, 0, 1.0, 0));
    g.add(maille(new THREE.SphereGeometry(0.025, 10, 8), lumineux(0xff4a5a, 1.6), 0, 1.05, 0));
    g.add(maille(new THREE.BoxGeometry(0.3, 0.3, 0.2), gris, 0, 0.55, 0));
    g.add(maille(new THREE.SphereGeometry(0.04, 12, 8), lumineux(0xffc94a, 1), 0, 0.57, 0.1));
    const bras: THREE.Group[] = [];
    for (const cote of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(cote * 0.18, 0.66, 0);
      const b = maille(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 10), fonce, cote * 0.0, -0.13, 0);
      const main = maille(new THREE.SphereGeometry(0.045, 12, 8), gris, 0, -0.27, 0);
      pivot.add(b, main);
      g.add(pivot);
      bras.push(pivot);
    }
    const jambes: THREE.Group[] = [];
    for (const cote of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(cote * 0.08, 0.4, 0);
      pivot.add(maille(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 10), fonce, 0, -0.17, 0));
      pivot.add(maille(new THREE.BoxGeometry(0.1, 0.05, 0.14), mat(0x5a6674, 0.5, 0.3), 0, -0.35, 0.02));
      g.add(pivot);
      jambes.push(pivot);
    }
    g.userData.anime = (t: number) => {
      const temps = Math.floor(t * 4);
      bras[0]!.rotation.z = -2.2 + Math.sin(t * 8) * 0.5 - (temps % 2) * 0.6;
      bras[1]!.rotation.z = 0.6 + Math.sin(t * 8 + 1) * 0.5 + (temps % 2) * 1.2;
      jambes[0]!.rotation.z = Math.sin(t * 8) * 0.15;
      jambes[1]!.rotation.z = -Math.sin(t * 8) * 0.15;
    };
    return g;
  },
  // Médaille d'or gravée « 9.49 », suspendue à son ruban.
  'souvenir-2036-medaille-100m-9s49': () => {
    const g = new THREE.Group();
    const gravure = texture(256, 256, (c) => {
      const d = c.createRadialGradient(110, 100, 20, 128, 128, 128);
      d.addColorStop(0, '#fff1b0');
      d.addColorStop(1, '#c08a20');
      c.fillStyle = d;
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = '#8a6420';
      c.lineWidth = 10;
      c.beginPath();
      c.arc(128, 128, 104, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#7a5410';
      c.font = '900 76px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('9.49', 128, 134);
    });
    gravure.center.set(0.5, 0.5);
    gravure.rotation = Math.PI / 2;
    const face = new THREE.MeshStandardMaterial({ map: gravure, roughness: 0.3, metalness: 0.7, emissive: 0x6a4a10, emissiveIntensity: 0.25 });
    const disque = maille(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 48), [OR(), face, face], 0, 0.32, 0);
    disque.rotation.x = Math.PI / 2;
    g.add(disque);
    const ruban = (couleur: number, cote: number) => {
      const r = maille(new THREE.BoxGeometry(0.12, 0.55, 0.012), mat(couleur, 0.7), cote * 0.09, 0.82, -0.01);
      r.rotation.z = -cote * 0.28;
      return r;
    };
    g.add(ruban(0x2f5fb5, -1), ruban(0xc83a4a, 1), maille(new THREE.BoxGeometry(0.1, 0.06, 0.04), OR(), 0, 0.63, 0));
    return g;
  },
  // Palme d'or : feuilles dorées le long d'une tige, sur un socle de cristal.
  'souvenir-2033-palme-film-telephone': () => {
    const g = new THREE.Group();
    g.add(maille(new THREE.BoxGeometry(0.42, 0.16, 0.3), verre(0xdff2ff, 0.5), 0, 0.08, 0));
    const courbe = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(0.02, 0.6, 0), new THREE.Vector3(0.16, 1.0, 0));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(courbe, 20, 0.014, 8), OR()));
    for (let i = 1; i <= 9; i++) {
      const p = courbe.getPoint(i / 10);
      for (const cote of [-1, 1]) {
        const feuille = maille(new THREE.SphereGeometry(1, 12, 8), OR(), p.x, p.y, p.z);
        feuille.scale.set(0.12 - i * 0.006, 0.022, 0.03);
        feuille.position.x += cote * (0.09 - i * 0.004);
        feuille.position.y += 0.03;
        feuille.rotation.z = cote * 0.5;
        g.add(feuille);
      }
    }
    return g;
  },
  // Motrice de TGV à hydrogène, sur un bout de voie.
  'souvenir-2034-billet-tgv-hydrogene': () => {
    const g = new THREE.Group();
    const blanc = mat(0xf2f2f2, 0.35, 0.2);
    g.add(maille(new THREE.BoxGeometry(0.34, 0.03, 1.2), mat(0x6a6a6a, 0.6, 0.4), 0, 0.015, 0));
    g.add(maille(new THREE.BoxGeometry(0.28, 0.3, 0.7), blanc, 0, 0.25, -0.2));
    const nez = maille(new THREE.SphereGeometry(0.15, 24, 16), blanc, 0, 0.21, 0.15);
    nez.scale.set(0.95, 1, 2.6);
    g.add(nez);
    g.add(maille(new THREE.BoxGeometry(0.285, 0.05, 0.9), mat(0x3f6fb5, 0.4), 0, 0.18, -0.05));
    const vitre = maille(new THREE.SphereGeometry(0.1, 20, 12), mat(0x1d2a3a, 0.15, 0.5), 0, 0.3, 0.28);
    vitre.scale.set(1.15, 0.5, 1.6);
    g.add(vitre);
    for (const z of [-0.42, -0.02, 0.3]) for (const x of [-0.13, 0.13]) g.add(maille(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), mat(0x333333, 0.5, 0.5), x, 0.08, z).rotateZ(Math.PI / 2));
    for (let i = 0; i < 3; i++) g.add(maille(new THREE.SphereGeometry(0.05 + i * 0.02, 10, 8), verre(0xffffff, 0.45 - i * 0.1), 0, 0.5 + i * 0.12, -0.45 - i * 0.05));
    return g;
  },
  // Cœur imprimé en 3D, avec les fines couches de l'impression.
  'souvenir-2039-coeur-imprime-3d': () => {
    const g = new THREE.Group();
    const forme = new THREE.Shape();
    forme.moveTo(0, -0.42);
    forme.bezierCurveTo(-0.5, -0.05, -0.36, 0.38, 0, 0.18);
    forme.bezierCurveTo(0.36, 0.38, 0.5, -0.05, 0, -0.42);
    const coeur = maille(new THREE.ExtrudeGeometry(forme, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 6 }), mat(0xd4485a, 0.45, 0.05, 0.18), 0, 0.5, -0.08);
    g.add(coeur);
    for (let i = 0; i < 7; i++) {
      const anneau = maille(new THREE.TorusGeometry(0.3 - Math.abs(i - 3) * 0.05, 0.004, 4, 40), mat(0xffb0b8, 0.5, 0, 0.6), 0, 0.3 + i * 0.07, 0.04);
      anneau.scale.set(1.1, 0.25, 1);
      g.add(anneau);
    }
    g.add(maille(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), mat(0xb8323f, 0.5), -0.06, 0.78, 0.04).rotateZ(0.3));
    g.add(maille(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 12), mat(0x4a6ab0, 0.5), 0.1, 0.76, 0.04).rotateZ(-0.5));
    return g;
  },
  // Ballon de rugby sur son tee doré.
  'souvenir-2031-ballon-france-championne-rugby': () => {
    const g = new THREE.Group();
    g.add(maille(new THREE.CylinderGeometry(0.1, 0.16, 0.12, 24), OR(), 0, 0.06, 0));
    const ballon = maille(new THREE.SphereGeometry(0.3, 32, 20), mat(0xc79a5a, 0.7, 0, 0.1), 0, 0.38, 0);
    ballon.scale.set(0.62, 1, 0.62);
    ballon.rotation.z = 0.35;
    g.add(ballon);
    const couture = maille(new THREE.TorusGeometry(0.302, 0.008, 6, 48, Math.PI * 0.55), mat(0xffffff, 0.6, 0, 0.5), 0, 0.38, 0);
    couture.scale.set(0.62, 1, 0.62);
    couture.rotation.set(0, Math.PI / 2, 0.35 + Math.PI * 0.22);
    g.add(couture);
    return g;
  },
  // Globe protégé par la couche d'ozone, une sphère translucide.
  'souvenir-2040-couche-ozone-refermee': () => {
    const g = new THREE.Group();
    const terre = texture(512, 256, (c) => {
      c.fillStyle = '#2f62b0';
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = '#4f9a6e';
      for (const [x, y, rx, ry] of [[90, 90, 60, 40], [130, 170, 30, 50], [260, 80, 40, 30], [280, 150, 34, 56], [390, 90, 80, 40], [430, 180, 34, 22]] as const) {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#f4f4f4';
      c.fillRect(0, 0, 512, 14);
      c.fillRect(0, 242, 512, 14);
    });
    g.add(maille(new THREE.SphereGeometry(0.32, 40, 24), new THREE.MeshStandardMaterial({ map: terre, roughness: 0.6, emissive: 0x1a3060, emissiveIntensity: 0.3 }), 0, 0.5, 0));
    g.add(maille(new THREE.SphereGeometry(0.44, 40, 24), verre(0x8fd0ff, 0.22), 0, 0.5, 0));
    const fil = maille(new THREE.SphereGeometry(0.445, 16, 10), new THREE.MeshBasicMaterial({ color: 0x8fd0ff, wireframe: true, transparent: true, opacity: 0.25 }), 0, 0.5, 0);
    g.add(fil);
    return g;
  },
  // Casque d'astronaute à visière dorée, avec Mars en orbite.
  'souvenir-2039-premiers-pas-mars': () => {
    const g = new THREE.Group();
    g.add(maille(new THREE.SphereGeometry(0.34, 40, 28), mat(0xf4f4f4, 0.35, 0.1), 0, 0.5, 0));
    const visiere = maille(new THREE.SphereGeometry(0.345, 40, 28, Math.PI / 2 - 0.95, 1.9, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: 0xe0b040, roughness: 0.2, metalness: 0.55, emissive: 0xb07a20, emissiveIntensity: 0.55 }), 0, 0.5, 0);
    g.add(visiere);
    g.add(maille(new THREE.TorusGeometry(0.24, 0.05, 12, 40), mat(0xc0c6ce, 0.3, 0.7), 0, 0.2, 0).rotateX(Math.PI / 2));
    g.add(maille(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 32), mat(0xd5d8dc, 0.5, 0.3), 0, 0.1, 0));
    const mars = maille(new THREE.SphereGeometry(0.08, 24, 16), mat(0xd9603a, 0.8, 0, 0.35), 0.48, 0.85, 0);
    g.add(mars);
    g.userData.anime = (t: number) => mars.position.set(Math.cos(t * 0.8) * 0.5, 0.85, Math.sin(t * 0.8) * 0.5);
    return g;
  },
  // Flacon de vaccin, liquide bleu et étiquette manuscrite.
  'souvenir-2044-fin-du-paludisme': () => {
    const g = new THREE.Group();
    g.add(maille(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 32), verre(0xe8f6ff, 0.35), 0, 0.33, 0));
    g.add(maille(new THREE.CylinderGeometry(0.145, 0.145, 0.36, 32), mat(0x7ac0e8, 0.2, 0, 0.35), 0, 0.2, 0));
    g.add(maille(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 24), mat(0xe8e8e8, 0.4), 0, 0.68, 0));
    g.add(maille(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 24), mat(0x9aa3ad, 0.3, 0.7), 0, 0.78, 0));
    const etiquette = texture(256, 128, (c) => {
      c.fillStyle = '#fffdf6';
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = '#3355aa';
      c.font = 'italic 700 40px "Comic Sans MS", cursive';
      c.textAlign = 'center';
      c.fillText('Plus besoin', 128, 76);
    });
    const plan = maille(new THREE.CylinderGeometry(0.163, 0.163, 0.18, 32, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: etiquette, roughness: 0.8, emissive: 0x333333, emissiveIntensity: 0.3 }), 0, 0.42, 0);
    g.add(plan);
    return g;
  },
  // Ampoule allumée au cœur d'anneaux de fusion qui tournent.
  'souvenir-2045-ampoule-fusion': () => {
    const g = new THREE.Group();
    g.add(maille(new THREE.SphereGeometry(0.24, 32, 24), lumineux(0xfff1b8, 1.6), 0, 0.6, 0));
    g.add(maille(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 24), mat(0xc0c6ce, 0.3, 0.8), 0, 0.34, 0));
    for (let i = 0; i < 3; i++) g.add(maille(new THREE.TorusGeometry(0.11, 0.012, 6, 24), mat(0xa9b0b8, 0.3, 0.8), 0, 0.29 - i * 0.04, 0).rotateX(Math.PI / 2));
    g.add(maille(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 16), mat(0x555555, 0.5, 0.5), 0, 0.15, 0));
    const anneaux = new THREE.Group();
    anneaux.position.y = 0.6;
    anneaux.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 8, 64), lumineux(0xff9ad5, 1.8)));
    const a2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.01, 8, 64), lumineux(0x9ad5ff, 1.8));
    a2.rotation.x = Math.PI / 2.4;
    anneaux.add(a2);
    g.add(anneaux);
    g.userData.anime = (t: number) => { anneaux.rotation.y = t * 1.2; a2.rotation.z = t * 0.9; };
    return g;
  },
  // Vieux terminal : écran vert, invite de commande.
  'souvenir-2046-prompt-originel-nuit-info': () => {
    const g = new THREE.Group();
    const beige = mat(0xd8cfbe, 0.6);
    g.add(maille(new THREE.BoxGeometry(0.62, 0.48, 0.44), beige, 0, 0.52, -0.04));
    const ecran = texture(256, 192, (c) => {
      c.fillStyle = '#0c1610';
      c.fillRect(0, 0, 256, 192);
      c.fillStyle = '#5fe08f';
      c.font = '700 40px monospace';
      c.fillText('>_', 22, 64);
      c.fillStyle = '#5fe08f99';
      for (const [y, l] of [[100, 170], [130, 120], [160, 190]] as const) c.fillRect(22, y, l, 10);
    });
    g.add(maille(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ map: ecran, emissive: 0xffffff, emissiveMap: ecran, emissiveIntensity: 0.9 }), 0, 0.53, 0.181));
    g.add(maille(new THREE.BoxGeometry(0.22, 0.1, 0.2), beige, 0, 0.24, -0.04));
    g.add(maille(new THREE.BoxGeometry(0.64, 0.05, 0.24), mat(0xc4baa8, 0.6), 0, 0.025, 0.24));
    return g;
  },
};

/** Ramène l'objet à une hauteur de 1, posé sur y = 0 et centré. */
function normaliser(g: THREE.Group): THREE.Group {
  const boite = new THREE.Box3().setFromObject(g);
  const taille = boite.getSize(new THREE.Vector3());
  const k = 1 / Math.max(taille.y, taille.x * 0.9, 0.001);
  const centre = boite.getCenter(new THREE.Vector3());
  const racine = new THREE.Group();
  g.position.set(-centre.x, -boite.min.y, -centre.z);
  racine.add(g);
  racine.scale.setScalar(k);
  racine.userData.anime = g.userData.anime;
  return racine;
}

export const aUnObjet3D = (id: string) => id in OBJETS;

/** Construit l'objet 3D d'un souvenir, ou null s'il n'en a pas. */
export function objet3D(id: string): THREE.Group | null {
  const fabrique = OBJETS[id];
  return fabrique ? normaliser(fabrique()) : null;
}
