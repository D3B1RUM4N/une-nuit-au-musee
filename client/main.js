// Client 3D point and click. Toute la logique est sur le serveur : ce fichier
// affiche la scène, envoie les actions et montre les résultats.
import * as THREE from 'three';

// ---------- API ----------
async function api(chemin, corps) {
  const rep = await fetch(chemin, {
    method: corps ? 'POST' : 'GET',
    headers: { accept: 'application/json', ...(corps ? { 'content-type': 'application/json' } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const json = await rep.json();
  if (!rep.ok) throw new Error(json.erreur ?? 'Erreur');
  return json;
}

const $ = (s) => document.querySelector(s);
const etat = { partie: null, catalogue: [], calme: matchMedia('(prefers-reduced-motion: reduce)').matches };
const RARETE_COULEUR = { commun: 0x9aa4b2, rare: 0x3d8bff, epique: 0xb04dff, legendaire: 0xffb300 };
const RARETE_NOM = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire' };
const echapper = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Sons (synthétisés, aucun fichier externe) ----------
let audio;
function bip(freq = 880, duree = 0.08, type = 'square', volume = 0.04) {
  if (etat.calme) return;
  audio ??= new AudioContext();
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = volume;
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + duree);
}
const jingle = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => bip(f, 0.12, 'triangle', 0.06), i * 90));
const effet = (classe) => {
  if (etat.calme) return;
  document.body.classList.remove(classe); void document.body.offsetWidth; document.body.classList.add(classe);
};

// ---------- Scène ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07060d);
scene.fog = new THREE.Fog(0x07060d, 14, 30);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
const CIBLE = new THREE.Vector3(0, 2.6, -4);
camera.position.set(0, 3.2, 9);

scene.add(new THREE.AmbientLight(0x6655aa, 0.7));
const lumiere = new THREE.PointLight(0xff2bd6, 40, 30);
lumiere.position.set(0, 7, 2);
scene.add(lumiere);
const lumiere2 = new THREE.PointLight(0x22e6ff, 30, 30);
lumiere2.position.set(-6, 4, 4);
scene.add(lumiere2);

// Sol réfléchissant simple + murs.
const sol = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x120c22, metalness: 0.6, roughness: 0.35 }));
sol.rotation.x = -Math.PI / 2;
scene.add(sol);
const mur = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), new THREE.MeshStandardMaterial({ color: 0x1a1230 }));
mur.position.set(0, 5, -8);
scene.add(mur);

function etiquette(texte, couleur = '#ff2bd6', taille = 1) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 56px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = couleur; g.shadowBlur = 18; g.fillStyle = couleur;
  g.fillText(texte, 256, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  s.scale.set(4 * taille, 1 * taille, 1);
  return s;
}

const cliquables = [];
function cliquable(objet, action) {
  objet.traverse((o) => { o.userData.action = action; });
  cliquables.push(objet);
}

// Tableaux du musée : 40 emplacements sur le mur du fond (4 rangées de 10).
const tableaux = new Map();
const images = new Map(); // id -> Image chargée (servie par notre serveur, RGPD)
function chargerImage(s) {
  if (!s.image || images.has(s.id)) return;
  const img = new Image();
  img.onload = () => {
    images.set(s.id, img);
    const t = tableaux.get(s.id);
    if (t?.obtenu) { t.toile.material.map = textureTableau(s, true); t.toile.material.needsUpdate = true; }
  };
  img.src = `/${s.image}`;
}
function textureTableau(s, obtenu) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = obtenu ? '#10162a' : '#1b1b1f'; g.fillRect(0, 0, 256, 320);
  g.textAlign = 'center'; g.fillStyle = obtenu ? '#fff' : '#555';
  if (!obtenu) { g.font = 'bold 140px system-ui'; g.fillText('?', 128, 200); }
  else if (images.has(s.id)) {
    const img = images.get(s.id);
    const ratio = Math.max(256 / img.width, 250 / img.height);
    g.drawImage(img, (256 - img.width * ratio) / 2, (250 - img.height * ratio) / 2, img.width * ratio, img.height * ratio);
    g.fillStyle = '#000c'; g.fillRect(0, 250, 256, 70);
    g.fillStyle = '#fff'; g.font = 'bold 20px system-ui'; g.fillText(s.titre.slice(0, 22), 128, 280);
    g.font = '18px system-ui'; g.fillStyle = '#aaa'; g.fillText(String(s.annee), 128, 306);
  } else {
    g.font = 'bold 26px system-ui';
    const mots = s.titre.split(' '); let ligne = ''; let y = 120;
    for (const m of mots) {
      if (g.measureText(ligne + m).width > 220) { g.fillText(ligne, 128, y); ligne = ''; y += 32; }
      ligne += m + ' ';
    }
    g.fillText(ligne, 128, y);
    g.font = '22px system-ui'; g.fillStyle = '#aaa'; g.fillText(String(s.annee), 128, 290);
  }
  return new THREE.CanvasTexture(c);
}
function creerTableaux() {
  etat.catalogue.forEach((s, i) => {
    const col = i % 10, rang = Math.floor(i / 10);
    const groupe = new THREE.Group();
    groupe.position.set(-9 + col * 2, 8 - rang * 2.1, -7.9);
    const cadre = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x000000 }));
    const toile = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshBasicMaterial({ map: textureTableau(s, false) }));
    toile.position.z = 0.05;
    groupe.add(cadre, toile);
    scene.add(groupe);
    tableaux.set(s.id, { groupe, cadre, toile, s, obtenu: false });
    cliquable(groupe, { type: 'souvenir', id: s.id });
  });
}
function majTableaux() {
  const possedes = new Set(etat.partie?.musee ?? []);
  for (const t of tableaux.values()) {
    const obtenu = possedes.has(t.s.id);
    if (obtenu === t.obtenu) continue;
    t.obtenu = obtenu;
    if (obtenu) chargerImage(t.s);
    t.toile.material.map = textureTableau(t.s, obtenu);
    t.toile.material.needsUpdate = true;
    // Le cadre et sa lumière dépendent de la rareté.
    const couleur = obtenu ? RARETE_COULEUR[t.s.rarete] : 0x333333;
    t.cadre.material.color.setHex(couleur);
    t.cadre.material.emissive.setHex(obtenu && t.s.rarete !== 'commun' ? couleur : 0x000000);
    t.cadre.material.emissiveIntensity = t.s.rarete === 'legendaire' ? 1.2 : 0.5;
  }
}

// Casino : 4 machines + comptoir des caisses + croupier.
const machines = {};
[['roulette', 'ROULETTE', -6], ['roue', 'ROUE', -2.2], ['machine', 'MACHINE', 2.2], ['grattage', 'GRATTAGE', 6]].forEach(([jeu, nom, x]) => {
  const g = new THREE.Group();
  g.position.set(x, 0, 0.5);
  const corps = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1), new THREE.MeshStandardMaterial({ color: 0x241338, metalness: 0.5, roughness: 0.4 }));
  corps.position.y = 1.2;
  const ecran = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 12, 40), new THREE.MeshStandardMaterial({ color: 0xff2bd6, emissive: 0xff2bd6, emissiveIntensity: 1.5 }));
  ecran.position.set(0, 1.7, 0.55);
  const label = etiquette(nom, '#22e6ff', 0.55);
  label.position.set(0, 2.85, 0);
  g.add(corps, ecran, label);
  scene.add(g);
  machines[jeu] = ecran;
  cliquable(g, { type: 'jeu', jeu });
});
// Roue de la fortune en 3D, posée sur la machine « roue ». 20 segments comme sur le serveur.
const SEGMENTS_ROUE = [0, 5, 0, 1.5, 0, 0.5, 2, 0, 1.5, 0, 3, 0, 0.5, 0, 2, 1.5, 0, 0, 0, 0];
function textureRoue() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); const n = SEGMENTS_ROUE.length;
  SEGMENTS_ROUE.forEach((m, i) => {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n, a1 = a0 + (Math.PI * 2) / n;
    g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 250, a0, a1); g.closePath();
    g.fillStyle = m === 0 ? '#1b1b25' : m >= 3 ? '#ffb300' : i % 2 ? '#ff2bd6' : '#22e6ff'; g.fill();
    g.save(); g.translate(256, 256); g.rotate(a0 + Math.PI / n + Math.PI / 2);
    g.fillStyle = m === 0 ? '#777' : '#000'; g.font = 'bold 30px system-ui'; g.textAlign = 'center';
    g.fillText(m === 0 ? '✗' : `x${m}`, 0, -190); g.restore();
  });
  return new THREE.CanvasTexture(c);
}
const roue3d = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ map: textureRoue() }));
roue3d.position.set(-2.2, 1.7, 1.07);
scene.add(roue3d);
machines.roue.visible = false;
const aiguille = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
aiguille.position.set(-2.2, 2.38, 1.1); aiguille.rotation.z = Math.PI;
scene.add(aiguille);

const comptoir = new THREE.Group();
const bloc = new THREE.Mesh(new THREE.BoxGeometry(3, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x3a2a08, emissive: 0x332200 }));
bloc.position.y = 0.55;
const caisse = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0xffc83d, emissive: 0xffa000, emissiveIntensity: 0.8 }));
caisse.position.y = 1.5;
const labelCaisse = etiquette('CAISSES', '#ffc83d', 0.6);
labelCaisse.position.y = 2.5;
comptoir.add(bloc, caisse, labelCaisse);
comptoir.position.set(0, 0, 4);
scene.add(comptoir);
cliquable(comptoir, { type: 'caisses' });

const croupier = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 24, 1, true),
  new THREE.MeshStandardMaterial({ color: 0x22e6ff, emissive: 0x22e6ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
croupier.position.set(4.1, 1.3, 1.4);
scene.add(croupier);
cliquable(croupier, { type: 'croupier' });

// Borne d'arcade : le casse-briques, à part (sans effet sur la partie).
const borne = new THREE.Group();
const caisson = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.9), new THREE.MeshStandardMaterial({ color: 0x0d2a33, emissive: 0x062026 }));
caisson.position.y = 1.1;
const ecranBorne = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshStandardMaterial({ color: 0x22e6ff, emissive: 0x22e6ff, emissiveIntensity: 0.9 }));
ecranBorne.position.set(0, 1.55, 0.46);
const labelBorne = etiquette('ARCADE', '#22e6ff', 0.45);
labelBorne.position.y = 2.55;
borne.add(caisson, ecranBorne, labelBorne);
borne.position.set(3.4, 0, 5.2);
borne.scale.setScalar(0.65);
borne.rotation.y = -0.35;
scene.add(borne);
cliquable(borne, { type: 'arcade' });

// Particules (explosion de lumière) : caisse rare, gain, nouveau souvenir.
const gerbes = [];
function gerbe(position, couleur = 0xffb300, nombre = 120) {
  if (etat.calme) return;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(nombre * 3);
  const vit = [];
  for (let i = 0; i < nombre; i++) {
    pos.set([position.x, position.y, position.z], i * 3);
    vit.push(new THREE.Vector3((Math.random() - 0.5) * 0.25, Math.random() * 0.25, (Math.random() - 0.5) * 0.25));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: couleur, size: 0.12, transparent: true, opacity: 1 }));
  scene.add(points);
  gerbes.push({ points, vit, vie: 70 });
}
function majGerbes() {
  for (const g of gerbes) {
    const pos = g.points.geometry.attributes.position;
    g.vit.forEach((v, i) => { v.y -= 0.006; pos.setXYZ(i, pos.getX(i) + v.x, pos.getY(i) + v.y, pos.getZ(i) + v.z); });
    pos.needsUpdate = true;
    g.points.material.opacity = --g.vie / 70;
    if (g.vie <= 0) { scene.remove(g.points); g.points.geometry.dispose(); }
  }
  for (let i = gerbes.length - 1; i >= 0; i--) if (gerbes[i].vie <= 0) gerbes.splice(i, 1);
}

// ---------- Interaction point and click ----------
const raycaster = new THREE.Raycaster();
const souris = new THREE.Vector2();
function viser(e) {
  souris.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(souris, camera);
  return raycaster.intersectObjects(cliquables, true)[0]?.object.userData.action ?? null;
}
canvas.addEventListener('pointermove', (e) => {
  canvas.classList.toggle('survol', !!viser(e));
  camera.position.x = (e.clientX / innerWidth - 0.5) * 1.2; // léger parallaxe
});
canvas.addEventListener('click', (e) => {
  if (!$('#panneau').hidden || !etat.partie) return;
  const a = viser(e);
  if (!a) return;
  bip(660, 0.04);
  if (a.type === 'jeu') panneauJeu(a.jeu);
  else if (a.type === 'caisses') panneauCaisses();
  else if (a.type === 'souvenir') panneauSouvenir(a.id);
  else if (a.type === 'arcade') location.href = '/casse-briques';
  else if (a.type === 'croupier') dire(etat.partie.faillite ? 'Plus de neurones ? Tes souvenirs valent de l\'or...' : 'Une petite partie ? La chance tourne ce soir.');
});

function redimensionner() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', redimensionner);
redimensionner();

const horloge = new THREE.Timer();
renderer.setAnimationLoop(() => {
  horloge.update();
  const t = horloge.getElapsed();
  camera.lookAt(CIBLE);
  if (!etat.calme) {
    caisse.rotation.y = t * 0.8;
    croupier.material.opacity = 0.3 + Math.sin(t * 3) * 0.08;
    for (const m of Object.values(machines)) m.rotation.z = t * 0.6;
  }
  majGerbes();
  renderer.render(scene, camera);
});

// ---------- Interface 2D ----------
function majHud() {
  const p = etat.partie;
  $('#neurones').textContent = p.neurones;
  $('#progression').textContent = `${p.progression.obtenus} / ${p.progression.total}`;
  majTableaux();
}
let minuterieBulle;
function dire(texte) {
  const b = $('#bulle');
  b.textContent = texte; b.hidden = false;
  clearTimeout(minuterieBulle);
  minuterieBulle = setTimeout(() => { b.hidden = true; }, 6000);
}
function ouvrirPanneau(html, lateral = false) {
  const p = $('#panneau');
  p.innerHTML = html; p.hidden = false;
  p.classList.toggle('lateral', lateral);
  p.querySelector('[data-fermer]')?.addEventListener('click', fermerPanneau);
  p.querySelector('button, input')?.focus();
}
function fermerPanneau() { $('#panneau').hidden = true; }
addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerPanneau(); });

function appliquer(rep) {
  const etaitEnFaillite = etat.partie?.faillite;
  if (rep.etat) etat.partie = rep.etat;
  if (rep.croupier) dire(rep.croupier.texte);
  majHud();
  if (etat.partie.fin) setTimeout(afficherFin, 1800);
  else if (etat.partie.faillite && !etaitEnFaillite) setTimeout(alerteFaillite, 1800);
}

// Faillite : le croupier pousse à miser un souvenir (mécanique F4).
function alerteFaillite() {
  if (!$('#panneau').hidden && $('#panneau').classList.contains('lateral')) fermerPanneau();
  effet('secousse');
  ouvrirPanneau(`<h2>Plus assez de neurones</h2>
    <p>Il te reste ${etat.partie.neurones} neurones, moins que la mise minimale (${etat.partie.miseMin}).</p>
    <p><b>« Tes souvenirs valent de l'or. Un seul pari et tu repars. »</b> — le croupier</p>
    <p>Mise un souvenir sur un jeu : si tu gagnes, tu le gardes et tu empoches sa valeur. Si tu perds, il disparaît du musée.</p>
    <div class="actions">${['roulette', 'machine', 'roue', 'grattage'].map((j) => `<button class="principal" data-jeu="${j}">${j}</button>`).join('')}</div>
    <div class="actions"><button id="btn-partir">Arrêter et partir</button><button data-fermer>Regarder le musée</button></div>`);
  document.querySelectorAll('[data-jeu]').forEach((b) => b.addEventListener('click', () => panneauJeu(b.dataset.jeu)));
  $('#btn-partir').addEventListener('click', () => $('#btn-arreter').click());
}

function panneauSouvenir(id) {
  const s = etat.catalogue.find((x) => x.id === id);
  const obtenu = etat.partie.musee.includes(id);
  ouvrirPanneau(obtenu
    ? `<h2>${echapper(s.titre)}</h2><p class="r-${s.rarete}">${RARETE_NOM[s.rarete]} — ${s.valeur} neurones — ${s.annee}</p>
       ${s.image ? `<img src="/${echapper(s.image)}" alt="" style="max-width:100%" onerror="this.remove()">` : ''}
       <p>${echapper(s.description)}</p><div class="actions"><button data-fermer>Fermer</button></div>`
    : `<h2>Emplacement vide</h2><p>Ce souvenir n'a pas encore été retrouvé. Ouvre des caisses au comptoir.</p>
       <div class="actions"><button data-fermer>Fermer</button></div>`);
}

async function panneauCaisses() {
  const caisses = await api(`/p/${etat.partie.id}/caisses`);
  ouvrirPanneau(`<h2>Comptoir des caisses</h2>
    <div class="actions">${caisses.map((c) => `<button class="principal" data-caisse="${c.type}">${echapper(c.nom)} — ${c.prix} (${c.quantite} souvenir${c.quantite > 1 ? 's' : ''})</button>`).join('')}</div>
    <p id="res-caisse" class="resultat" aria-live="polite"></p>
    <div class="actions"><button data-fermer>Fermer</button></div>`);
  document.querySelectorAll('[data-caisse]').forEach((b) => b.addEventListener('click', () => ouvrir(b.dataset.caisse)));
}

async function ouvrir(type) {
  const zone = $('#res-caisse');
  try {
    const r = await api(`/p/${etat.partie.id}/caisse/${type}`, { ia: 'async' });
    const repliqueIa = r.croupier?.iaPossible ? api(`/p/${etat.partie.id}/croupier`).catch(() => null) : null;
    // Défilement façon roulette qui ralentit.
    const noms = r.defilement.map((id) => etat.catalogue.find((s) => s.id === id)?.titre ?? id);
    for (let i = 0; i < noms.length; i++) {
      zone.textContent = noms[i]; bip(400 + i * 40, 0.03);
      await new Promise((ok) => setTimeout(ok, etat.calme ? 20 : 40 + i * i * 4));
    }
    const s = r.souvenir;
    zone.innerHTML = r.tirages.map((t) => `<span class="r-${t.souvenir.rarete}">${echapper(t.souvenir.titre)} (${RARETE_NOM[t.souvenir.rarete]})</span>
      ${t.doublon ? `<small>doublon détruit : +${t.remboursement}</small>` : '<small>nouveau !</small>'}`).join('<br>');
    if (!r.doublon) {
      jingle();
      gerbe(new THREE.Vector3(0, 1.6, 4), RARETE_COULEUR[s.rarete], s.rarete === 'legendaire' ? 300 : s.rarete === 'commun' ? 60 : 150);
      const t = tableaux.get(s.id);
      if (t) gerbe(t.groupe.position.clone().add(new THREE.Vector3(0, 0, 0.3)), RARETE_COULEUR[s.rarete], 80);
      if (s.rarete !== 'commun') effet('flash');
    }
    appliquer(r);
    repliqueIa?.then((x) => { if (x?.croupier?.source === 'ia') dire(x.croupier.texte); });
  } catch (e) { zone.innerHTML = `<span class="erreur">${echapper(e.message)}</span>`; }
}

function panneauJeu(jeu) {
  const p = etat.partie;
  const possedes = etat.catalogue.filter((s) => p.musee.includes(s.id));
  const nom = { roulette: 'Roulette', machine: 'Machine à sous', roue: 'Roue de la fortune', grattage: 'Ticket à gratter' }[jeu];
  ouvrirPanneau(`<h2>${nom}</h2>
    <label for="mise">Mise en neurones (min ${p.miseMin}, max ${p.miseMax})</label>
    <input id="mise" type="number" min="0" max="${Math.min(p.neurones, p.miseMax)}" value="${p.faillite ? 0 : Math.min(p.neurones, 50)}">
    ${jeu === 'roulette' ? `<label>Couleur</label><div class="actions">
      <label><input type="radio" name="couleur" value="rouge" checked> Rouge</label>
      <label><input type="radio" name="couleur" value="noir"> Noir</label></div>` : ''}
    ${possedes.length ? `<label>Ajouter des souvenirs à la mise</label><div class="souvenirs">${possedes.map((s) =>
      `<label><input type="checkbox" value="${s.id}"> <span class="r-${s.rarete}">${echapper(s.titre)}</span> (${s.valeur})</label>`).join('')}</div>` : ''}
    <p id="res-jeu" class="resultat" aria-live="polite"></p>
    <div class="actions"><button class="principal" id="btn-miser">Jouer</button><button data-fermer>Fermer</button></div>`, true);
  $('#btn-miser').addEventListener('click', () => miser(jeu));
}

// ---------- Animations propres à chaque jeu ----------
const attendre = (ms) => new Promise((ok) => setTimeout(ok, etat.calme ? Math.min(ms, 30) : ms));
const SYMB = { NEURONE: '🧠', CERISE: '🍒', ETOILE: '⭐', CLOCHE: '🔔', '7': '7️⃣' };

async function animerJeu(jeu, r, zone) {
  const d = r.details;
  if (jeu === 'roulette') {
    // La bille passe sur des numéros de plus en plus lentement.
    for (let i = 0; i < 22; i++) {
      const n = i === 21 ? d.numero : Math.floor(Math.random() * 37);
      const c = n === 0 ? '#1f9d55' : [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n) ? '#d62839' : '#222';
      zone.innerHTML = `<span style="display:inline-block;min-width:3.5rem;padding:.3rem;border-radius:50%;background:${c}">${n}</span>`;
      bip(500 + (i % 2) * 120, 0.02); machines.roulette.rotation.z += 0.6;
      await attendre(25 + i * i * 0.7);
    }
    zone.innerHTML += ` ${d.tombe.toUpperCase()}`;
  } else if (jeu === 'machine') {
    // Les rouleaux s'arrêtent un par un ; le dernier traîne (presque-gagné).
    const affiche = ['❔', '❔', '❔'];
    const cles = Object.keys(SYMB);
    for (let rouleau = 0; rouleau < 3; rouleau++) {
      const tours = rouleau === 2 && r.presque ? 18 : 10;
      for (let i = 0; i < tours; i++) {
        affiche[rouleau] = SYMB[cles[Math.floor(Math.random() * cles.length)]];
        zone.innerHTML = `<span style="font-size:2.2rem;letter-spacing:.6rem">${affiche.join('')}</span>`;
        bip(350 + i * 15, 0.02); machines.machine.rotation.z += 0.5;
        await attendre(rouleau === 2 && r.presque ? 40 + i * 6 : 45);
      }
      affiche[rouleau] = SYMB[d.rouleaux[rouleau]];
      zone.innerHTML = `<span style="font-size:2.2rem;letter-spacing:.6rem">${affiche.join('')}</span>`;
      bip(220, 0.08, 'sawtooth');
    }
  } else if (jeu === 'roue') {
    // La roue 3D tourne et s'arrête sur le bon segment.
    const n = d.segments.length;
    const pas = (Math.PI * 2) / n;
    const cible = roue3d.rotation.z - (roue3d.rotation.z % (Math.PI * 2)) + Math.PI * 2 * 5 + d.index * pas;
    const depart = roue3d.rotation.z; const duree = etat.calme ? 200 : 2600; const t0 = performance.now();
    let dernier = -1;
    await new Promise((ok) => {
      (function tourner() {
        const t = Math.min(1, (performance.now() - t0) / duree);
        roue3d.rotation.z = depart + (cible - depart) * (1 - (1 - t) ** 3);
        const seg = Math.round(roue3d.rotation.z / pas) % n;
        if (seg !== dernier) { dernier = seg; bip(700, 0.015); }
        zone.textContent = `🎡 x${d.segments[seg]}`;
        if (t < 1) requestAnimationFrame(tourner); else ok();
      })();
    });
    zone.innerHTML = `🎡 La roue s'arrête sur <b>x${d.segments[d.index]}</b>`;
  } else if (jeu === 'grattage') {
    // Le ticket se gratte case par case.
    const cases = d.grille.map(() => '▒▒');
    const rendre = () => {
      zone.innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,4rem);gap:.3rem;justify-content:center">${cases.map((c) =>
        `<span style="background:#2a1a40;border:1px solid #ff2bd6;padding:.4rem">${c}</span>`).join('')}</div>`;
    };
    for (let i = 0; i < 9; i++) {
      cases[i] = d.grille[i]; rendre(); bip(900 - i * 40, 0.03, 'triangle');
      await attendre(i === 8 && r.presque ? 700 : 160);
    }
  }
}

async function miser(jeu) {
  const zone = $('#res-jeu');
  const corps = {
    mise: Number($('#mise').value || 0),
    souvenirs: [...document.querySelectorAll('.souvenirs input:checked')].map((i) => i.value),
    couleur: document.querySelector('input[name=couleur]:checked')?.value,
  };
  $('#btn-miser').disabled = true;
  try {
    const r = await api(`/p/${etat.partie.id}/jouer/${jeu}`, { ...corps, ia: 'async' });
    const repliqueIa = r.croupier?.iaPossible ? api(`/p/${etat.partie.id}/croupier`).catch(() => null) : null;
    await animerJeu(jeu, r, zone);
    zone.innerHTML += `<br>${r.gagne ? `GAGNÉ : +${r.gain}` : r.presque ? 'PERDU... à un cheveu !' : r.gain > 0 ? `Retour : ${r.gain}` : 'PERDU'}
      ${r.perdus.length ? `<br><span class="erreur">${r.perdus.length} souvenir(s) perdu(s)</span>` : ''}`;
    if (r.gagne) {
      jingle(); effet('flash');
      const m = jeu === 'roue' ? roue3d : machines[jeu];
      gerbe(m.getWorldPosition(new THREE.Vector3()), 0xffc83d, r.multiplicateur >= 5 ? 300 : 120);
    } else effet('secousse');
    appliquer(r);
    // La réplique IA arrive pendant/après l'animation et remplace la réplique écrite.
    repliqueIa?.then((x) => { if (x?.croupier?.source === 'ia') dire(x.croupier.texte); });
  } catch (e) { zone.innerHTML = `<span class="erreur">${echapper(e.message)}</span>`; }
  const btn = $('#btn-miser'); if (btn) btn.disabled = false;
}

// Mise en scène de fin dans la 3D avant le bilan.
async function sceneDeFin(fin) {
  if (fin === 'victoire') {
    for (const t of tableaux.values()) gerbe(t.groupe.position.clone().add(new THREE.Vector3(0, 0, 0.4)), RARETE_COULEUR[t.s.rarete], 40);
    jingle(); setTimeout(jingle, 500);
  } else if (fin === 'defaite') {
    // Le musée s'éteint.
    for (let i = 0; i <= 20; i++) {
      lumiere.intensity = 40 * (1 - i / 20); lumiere2.intensity = 30 * (1 - i / 20);
      await attendre(60);
    }
    bip(110, 0.6, 'sawtooth', 0.05);
  }
  await attendre(fin === 'abandon' ? 0 : 1200);
}

async function afficherFin() {
  await sceneDeFin(etat.partie.fin);
  const r = await api(`/p/${etat.partie.id}/fin`);
  const b = r.bilan.resume; const v = r.verite;
  const titre = { victoire: 'Musée complet !', defaite: 'Tout est perdu', abandon: 'Tu as arrêté' }[b.fin];
  ouvrirPanneau(`<h2>${titre}</h2>
    <p>${b.souvenirs}/${b.totalSouvenirs} souvenirs, ${b.soldeFinal} neurones, ${b.paris} paris, ${b.caisses} caisses.</p>
    <h3>Bilan de l'analyste</h3><p>${echapper(r.bilan.analyse.texte)}</p>
    <h3>Écran de vérité</h3>
    <table><tr><th>Caisse</th><th>Prix</th><th>Légendaire</th><th>Coût moyen du musée</th></tr>
      ${v.caisses.map((c) => `<tr><td>${echapper(c.nom)}</td><td>${c.prix}</td><td>${Math.round(c.probas.legendaire * 100)} %</td><td>${c.coutMoyenCollection}</td></tr>`).join('')}</table>
    <p>Pour 100 neurones misés, tu récupères en moyenne : ${Object.entries(v.retourAuJoueur).map(([j, x]) => `${j} ${x}`).join(', ')}.
      La maison gagne toujours.</p>
    <p class="petit">${echapper(v.aide)}</p>
    ${htmlPartage(`J'ai fini « Une nuit au musée » avec ${b.souvenirs}/${b.totalSouvenirs} souvenirs.`)}
    <div class="actions"><button class="principal" onclick="location.reload()">Rejouer</button></div>`);
}

// Raccourcis accessibles au clavier (mêmes actions que le clic dans la scène).
function panneauMusee() {
  const possedes = etat.catalogue.filter((s) => etat.partie.musee.includes(s.id));
  ouvrirPanneau(`<h2>Mon musée (${possedes.length}/${etat.catalogue.length})</h2>
    ${possedes.length ? `<ul>${possedes.map((s) => `<li><button data-souvenir="${s.id}" class="discret">${echapper(s.titre)}</button> <span class="r-${s.rarete}">${RARETE_NOM[s.rarete]}</span>, ${s.valeur}</li>`).join('')}</ul>` : '<p>Aucun souvenir pour l\'instant.</p>'}
    <div class="actions"><button data-fermer>Fermer</button></div>`);
  document.querySelectorAll('[data-souvenir]').forEach((b) => b.addEventListener('click', () => panneauSouvenir(b.dataset.souvenir)));
}
document.querySelectorAll('[data-aller]').forEach((b) => b.addEventListener('click', () => {
  if (!etat.partie) return;
  const a = b.dataset.aller;
  if (a === 'caisses') panneauCaisses();
  else if (a === 'musee') panneauMusee();
  else if (a === 'arcade') location.href = '/casse-briques';
  else panneauJeu(a);
}));

// ---------- Partage : simples liens, aucun script tiers chargé (RGPD) ----------
function liensPartage(message) {
  const url = encodeURIComponent(location.origin);
  const texte = encodeURIComponent(`${message} ${location.origin}`);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    bluesky: `https://bsky.app/intent/compose?text=${texte}`,
    mastodon: `https://mastodonshare.com/?text=${texte}`,
  };
}
function htmlPartage(message) {
  const l = liensPartage(message);
  return `<p class="petit">Partager : <a href="${l.linkedin}" target="_blank" rel="noopener noreferrer">LinkedIn</a> ·
    <a href="${l.bluesky}" target="_blank" rel="noopener noreferrer">Bluesky</a> ·
    <a href="${l.mastodon}" target="_blank" rel="noopener noreferrer">Mastodon</a></p>`;
}

// ---------- Démarrage ----------
$('#url-curl').textContent = location.origin;
{
  const l = liensPartage("Une nuit au musée : reconstitue les souvenirs de l'humanité... sans te faire avoir par le casino.");
  $('#partage-linkedin').href = l.linkedin; $('#partage-bluesky').href = l.bluesky; $('#partage-mastodon').href = l.mastodon;
}
$('#btn-calme').addEventListener('click', (e) => {
  etat.calme = !etat.calme;
  document.body.classList.toggle('calme', etat.calme);
  e.currentTarget.setAttribute('aria-pressed', String(etat.calme));
});
$('#btn-arreter').addEventListener('click', async () => {
  if (!etat.partie || etat.partie.fin) return;
  await api(`/p/${etat.partie.id}/arreter`, {});
  etat.partie.fin = 'abandon';
  afficherFin();
});
$('#btn-jouer').addEventListener('click', async () => {
  etat.catalogue = await api('/souvenirs');
  creerTableaux();
  const id = sessionStorage.getItem('partie');
  etat.partie = id ? await api(`/p/${id}`).catch(() => null) : null;
  if (!etat.partie || etat.partie.fin) {
    const r = await api('/nouvelle', {});
    etat.partie = r; dire(r.croupier.texte);
  }
  sessionStorage.setItem('partie', etat.partie.id);
  majHud();
  $('#accueil').hidden = true;
});
