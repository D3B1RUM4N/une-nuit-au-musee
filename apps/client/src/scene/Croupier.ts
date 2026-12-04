// Le croupier : un bonhomme en smoking (gilet, chemise blanche, rose à la boutonnière).
// Construit avec des formes simples, sans fichier de modèle. Il regarde vers +z ; l'origine est au sol.
import * as THREE from 'three';

const mat = (color: number, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });

const PEAU = mat(0xe8b998, 0.6);
const SMOKING = mat(0x111114, 0.65);
const SATIN = mat(0x1d1d24, 0.3);
const CHEMISE = mat(0xf4f1ea, 0.8);
const POILS = mat(0x2b1a10, 0.9);
const ROSE = mat(0xb3122a, 0.5);
const FEUILLE = mat(0x2f6b2a, 0.6);
const OR = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7, roughness: 0.3 });

function piece(geometrie: THREE.BufferGeometry, materiau: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geometrie, materiau);
  m.position.set(x, y, z);
  return m;
}

function jambesEtBras(g: THREE.Group): void {
  for (const cote of [-1, 1]) {
    g.add(piece(new THREE.CylinderGeometry(0.095, 0.085, 0.85, 16), SMOKING, cote * 0.11, 0.425, 0));
    g.add(piece(new THREE.BoxGeometry(0.13, 0.08, 0.26), SATIN, cote * 0.11, 0.04, 0.05));

    const bras = new THREE.Group();
    bras.name = 'bras';
    bras.position.set(cote * 0.31, 1.5, 0);
    bras.rotation.z = cote * 0.12;
    bras.add(piece(new THREE.CylinderGeometry(0.075, 0.07, 0.56, 16), SMOKING, 0, -0.28, 0));
    bras.add(piece(new THREE.CylinderGeometry(0.066, 0.066, 0.04, 16), CHEMISE, 0, -0.58, 0));
    bras.add(piece(new THREE.SphereGeometry(0.065, 16, 12), PEAU, 0, -0.65, 0));
    g.add(bras);
  }
}

function buste(g: THREE.Group): void {
  g.add(piece(new THREE.CylinderGeometry(0.225, 0.215, 0.7, 24), CHEMISE, 0, 1.2, 0));
  g.add(piece(new THREE.CylinderGeometry(0.232, 0.222, 0.51, 24), SATIN, 0, 1.105, 0));
  for (let i = 0; i < 3; i++) g.add(piece(new THREE.SphereGeometry(0.014, 8, 6), OR, 0, 0.98 + i * 0.12, 0.234));

  // Veste ouverte devant (theta = 0 pointe vers +z) : on voit le gilet et la chemise.
  const ouverture = 0.5;
  g.add(piece(new THREE.CylinderGeometry(0.265, 0.245, 0.72, 32, 1, false, ouverture, Math.PI * 2 - ouverture * 2), SMOKING, 0, 1.2, 0));
  for (const cote of [-1, 1]) {
    const revers = piece(new THREE.BoxGeometry(0.06, 0.4, 0.01), SATIN, cote * 0.118, 1.27, 0.232);
    revers.rotation.set(0, cote * 0.47, cote * 0.14);
    g.add(revers);
  }

  const noeud = piece(new THREE.OctahedronGeometry(0.05), SATIN, 0, 1.51, 0.25);
  noeud.scale.set(1.8, 0.8, 0.5);
  g.add(noeud);

  // Rose à la boutonnière, sur le revers gauche (le côté +x quand il nous fait face).
  const rose = new THREE.Group();
  rose.position.set(0.16, 1.42, 0.215);
  rose.add(piece(new THREE.SphereGeometry(0.028, 12, 10), ROSE, 0, 0, 0.012));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rose.add(piece(new THREE.SphereGeometry(0.022, 10, 8), ROSE, Math.cos(a) * 0.025, Math.sin(a) * 0.025, 0));
  }
  const feuille = piece(new THREE.SphereGeometry(0.03, 8, 6), FEUILLE, -0.03, -0.035, -0.004);
  feuille.scale.set(1, 0.45, 0.25);
  feuille.rotation.z = 0.6;
  rose.add(feuille);
  g.add(rose);
}

function tete(g: THREE.Group): void {
  g.add(piece(new THREE.CylinderGeometry(0.06, 0.065, 0.12, 16), PEAU, 0, 1.6, 0));
  g.add(piece(new THREE.CylinderGeometry(0.078, 0.082, 0.06, 16), CHEMISE, 0, 1.57, 0));
  g.add(piece(new THREE.SphereGeometry(0.17, 24, 18), PEAU, 0, 1.78, 0));

  // Cheveux courts : une calotte basculée vers l'arrière pour dégager le front.
  const cheveux = piece(new THREE.SphereGeometry(0.178, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), POILS, 0, 1.79, -0.01);
  cheveux.rotation.x = -0.35;
  g.add(cheveux);

  for (const cote of [-1, 1]) {
    g.add(piece(new THREE.SphereGeometry(0.016, 8, 6), POILS, cote * 0.058, 1.81, 0.152));
    const moustache = piece(new THREE.SphereGeometry(0.04, 12, 8), POILS, cote * 0.036, 1.735, 0.158);
    moustache.scale.set(1.1, 0.35, 0.45);
    moustache.rotation.z = cote * -0.25;
    g.add(moustache);
  }
  g.add(piece(new THREE.SphereGeometry(0.024, 10, 8), PEAU, 0, 1.765, 0.17));
}

/** Un peu plus grand que nature, pour qu'on le repère de loin dans le hall. */
const TAILLE = 1.5;

export function construireCroupier(): THREE.Group {
  const corps = new THREE.Group();
  jambesEtBras(corps);
  buste(corps);
  tete(corps);
  corps.scale.setScalar(TAILLE);
  return new THREE.Group().add(corps);
}

/** Lève les bras devant lui, de 0 (le long du corps) à 1 (tendus vers le joueur, un peu au-dessus de l'horizontale). */
export function tendreBras(croupier: THREE.Object3D, part: number): void {
  croupier.traverse((o) => { if (o.name === 'bras') o.rotation.x = -part * 1.75; });
}
