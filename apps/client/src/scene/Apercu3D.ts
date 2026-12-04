// Petit rendu 3D séparé pour montrer l'objet d'un souvenir dans la fiche ou à
// l'ouverture d'une caisse : l'objet tourne sur un socle, sous un projecteur.
// Un seul rendu est partagé : son canvas passe d'un conteneur à l'autre.
import * as THREE from 'three';
import { etat } from '../etat.ts';
import { objet3D } from './Objets3D.ts';

let rendu: THREE.WebGLRenderer | null = null;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
const support = new THREE.Group();
let objet: THREE.Group | null = null;
let boucle = 0;

function preparer(): THREE.WebGLRenderer {
  if (rendu) return rendu;
  rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.outputColorSpace = THREE.SRGBColorSpace;
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x2a1810, 1.4));
  const projecteur = new THREE.DirectionalLight(0xffffff, 2.4);
  projecteur.position.set(1.5, 3, 2.5);
  const contre = new THREE.DirectionalLight(0x9ad5ff, 1.2);
  contre.position.set(-2, 1.5, -2);
  scene.add(projecteur, contre);
  // Socle sombre à liseré doré.
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.14, 48), new THREE.MeshStandardMaterial({ color: 0x1d1714, roughness: 0.4, metalness: 0.3 }));
  socle.position.y = -0.07;
  const lisere = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.015, 8, 64), new THREE.MeshStandardMaterial({ color: 0xd9a932, metalness: 0.9, roughness: 0.25, emissive: 0x6a4a10, emissiveIntensity: 0.4 }));
  lisere.rotation.x = Math.PI / 2;
  scene.add(socle, lisere, support);
  camera.position.set(0, 0.85, 3.1);
  camera.lookAt(0, 0.48, 0);
  return rendu;
}

/**
 * Affiche l'objet 3D du souvenir `id` dans `conteneur` (taille du conteneur).
 * Renvoie false si le souvenir n'a pas d'objet 3D.
 */
export function monterApercu(conteneur: HTMLElement, id: string): boolean {
  const nouveau = objet3D(id);
  if (!nouveau) return false;
  const r = preparer();
  if (objet) support.remove(objet);
  objet = nouveau;
  support.add(objet);
  const l = Math.max(conteneur.clientWidth, 120);
  const h = Math.max(conteneur.clientHeight, 120);
  r.setSize(l, h, false);
  r.domElement.style.width = '100%';
  r.domElement.style.height = '100%';
  camera.aspect = l / h;
  camera.updateProjectionMatrix();
  conteneur.replaceChildren(r.domElement);
  cancelAnimationFrame(boucle);
  const t0 = performance.now();
  const image = () => {
    // Le canvas a quitté la page (fiche fermée, caisse terminée) : on arrête.
    if (!r.domElement.isConnected) return;
    const t = (performance.now() - t0) / 1000;
    if (!etat.calme) {
      support.rotation.y = t * 0.7;
      (objet?.userData.anime as ((t: number) => void) | undefined)?.(t);
    }
    r.render(scene, camera);
    boucle = requestAnimationFrame(image);
  };
  image();
  return true;
}
