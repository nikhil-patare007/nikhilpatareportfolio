/* 3D Manufacturing Showcase — interactive viewer (three.js, loaded as an ES module).
   Opened from the "Prototype" panel via window.PrototypeViewer.open(). */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- EDIT HERE: parts shown in the viewer ----------
   `match` is tested against mesh names inside the 3D file (lower-cased). */
const MODEL_URL = new URL('models/bike.glb', document.baseURI).href;   // relative → works at any hosting path
const PARTS = [
  { id: 'all', label: 'Complete Motorcycle', keywords: 'bike full whole vehicle', match: null,
    tag: 'Prototype Model', text: 'Pick a component to see what is manufactured in our workshop.', specs: [] },
  { id: 'exhaust', label: 'Exhaust / Silencer Assembly', keywords: 'muffler silencer header pipe',
    match: /^(headers and pipe|exhaust (barrel|mesh|ring|bolt)|header (nuts|studs))$/,
    tag: 'Manufactured Here', text: 'Header pipes and silencer are fabricated, welded and finished in our workshop.',
    specs: [['Process', 'Tube bending · TIG welding'], ['Finish', 'Powder coat / chrome'], ['Material', 'Mild & stainless steel']] },
  { id: 'handlebar', label: 'Handlebar (Steering)', keywords: 'handle steering bars grips',
    match: /^(handlebars|grips|bar ends|bar end bolts|bar clamps|bars bolts)$/,
    tag: 'Manufactured Here', text: 'Handlebars are CNC tube-bent to spec and finished in our factory.',
    specs: [['Process', 'CNC tube bending'], ['Finish', 'Zinc / chrome plating'], ['Inspection', 'Jig-checked geometry']] },
];

const $ = (s, r = document) => r.querySelector(s);
const norm = s => s.toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
const GLOW = new THREE.Color(0x1de9b6);   // site brand mint

const modal = $('#pvModal');
const stage = $('.pv-stage', modal), label = $('.pv-label', modal), zoom = $('.pv-zoom input', modal);
const $$ = (s, r = modal) => [...r.querySelectorAll(s)];
let ready = false, running = false, raf = 0, lastFocus = null;
let renderer, scene, camera, controls, tween = null, labelAnchor = null;
const mats = [], partMeshes = {}, minD = 0.8, maxD = 7;

/* ---------- open / close ---------- */
function open() {
  lastFocus = document.activeElement;
  modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
  if (!ready) init(); else resize();
  running = true; loop();
}
function close() {
  modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
  running = false; cancelAnimationFrame(raf); lastFocus?.focus?.();
}
$('.pv-close', modal).addEventListener('click', close);
addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) close(); });
window.PrototypeViewer = { open, close };
console.info('[3D viewer] ready — three.js r' + THREE.REVISION);

function fail(msg, err) {
  console.error('[3D viewer]', msg, err || '');
  const box = $('.pv-loading', modal); box.classList.remove('done');
  $('.bar', box).style.display = 'none';
  $('p', box).innerHTML = '⚠ ' + msg + '<br><small>Open the browser console (F12) for details.</small>';
}

/* ---------- scene ---------- */
function init() {
  ready = true;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
  catch (e) { return fail('WebGL is not available in this browser (check hardware acceleration).', e); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1b1b);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x222222, 0.6));

  camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  camera.position.set(3, 2, 4);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;   // no polar clamp → rotate in ALL directions
  controls.screenSpacePanning = true; controls.minDistance = minD; controls.maxDistance = maxD;
  controls.addEventListener('change', syncSlider);

  new ResizeObserver(resize).observe(stage); resize();
  bindUI(); loadModel();
}

function loadModel() {
  const bar = $('.pv-loading .bar b', modal);
  new GLTFLoader().load(MODEL_URL, gltf => {
    const obj = gltf.scene;
    obj.updateMatrixWorld(true);
    let size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
    if (size.y > Math.max(size.x, size.z)) { obj.rotation.x = -Math.PI / 2; obj.updateMatrixWorld(true); }   // lying-down export fix
    const pivot = new THREE.Group(); pivot.add(obj); scene.add(pivot);
    let box = new THREE.Box3().setFromObject(pivot); size = box.getSize(new THREE.Vector3());
    obj.scale.setScalar(2.4 / Math.max(size.x, size.y, size.z)); pivot.updateMatrixWorld(true);
    box.setFromObject(pivot); const c = box.getCenter(new THREE.Vector3());
    obj.position.set(-c.x, -box.min.y, -c.z); pivot.updateMatrixWorld(true);
    size = new THREE.Box3().setFromObject(pivot).getSize(new THREE.Vector3());
    if (size.z > size.x) pivot.rotation.y = Math.PI / 2;   // bike length along X
    pivot.updateMatrixWorld(true);

    obj.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false;
      const prep = m => { m = m.clone(); m.userData = { o: { op: m.opacity, tr: m.transparent, dw: m.depthWrite, em: m.emissive?.clone(), ei: m.emissiveIntensity }, k: 0, f: 0, tk: 0, tf: 0, ghost: false }; mats.push(m); return m; };
      o.material = Array.isArray(o.material) ? o.material.map(prep) : prep(o.material);
    });
    PARTS.filter(p => p.match).forEach(p => {
      const set = new Set();
      obj.traverse(o => { if (p.match.test(norm(o.name))) o.traverse(m => m.isMesh && set.add(m)); });
      partMeshes[p.id] = [...set]; if (!set.size) console.warn('3D viewer: no meshes matched for', p.id);
    });
    select('all', true); $('.pv-loading', modal).classList.add('done');
  }, e => {
    if (e.total) bar.style.width = (e.loaded / e.total * 100) + '%';
    if (e.total && e.loaded >= e.total) $('.pv-loading p', modal).textContent = 'Processing model… (a few seconds)';
  },
  err => fail('Could not load the 3D model: ' + (err && err.message ? err.message : 'file not found at ' + MODEL_URL), err));
}

/* ---------- selection / highlight ---------- */
function select(id, instant) {
  const part = PARTS.find(p => p.id === id), set = partMeshes[id];
  mats.forEach(m => { m.userData.tk = 0; m.userData.tf = 0; });
  if (set?.length) {
    const focus = new Set(set);
    scene.traverse(o => { if (!o.isMesh) return; const f = focus.has(o);
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.userData.tf = f ? 1 : 0; m.userData.tk = f ? 0 : 1; }); });
    const box = new THREE.Box3(); set.forEach(m => box.expandByObject(m));
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    labelAnchor = c; flyTo(c, Math.max(0.9, Math.max(s.x, s.y, s.z) * 2.4));
  } else { labelAnchor = null; resetView(!instant); }
  label.style.display = 'none'; $('b', label).textContent = part.label;
  $$('.pv-list button').forEach(b => b.classList.toggle('active', b.dataset.id === id));
  $('.pv-info', modal).innerHTML = `<span class="pv-tag">${part.tag}</span><div>${part.text}</div>` +
    (part.specs.length ? `<dl>${part.specs.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>` : '');
}

function updateMaterials() {
  for (const m of mats) {
    const u = m.userData; u.k += (u.tk - u.k) * 0.12; u.f += (u.tf - u.f) * 0.12;
    const ghost = u.k > 0.01;
    if (ghost !== u.ghost) { u.ghost = ghost; m.transparent = ghost || u.o.tr; m.depthWrite = ghost ? false : u.o.dw; m.needsUpdate = true; }
    m.opacity = u.o.op * (1 - 0.88 * u.k);
    if (m.emissive && u.o.em) { m.emissive.copy(u.o.em).lerp(GLOW, u.f * 0.9); m.emissiveIntensity = u.o.ei + u.f * 0.35; }
  }
}

/* ---------- camera ---------- */
function flyTo(target, dist, dir) {
  dir = (dir || camera.position.clone().sub(controls.target)).normalize();
  tween = { t0: performance.now(), d: 900, p0: camera.position.clone(), g0: controls.target.clone(),
    p1: target.clone().addScaledVector(dir, dist), g1: target.clone() };
}
function resetView(animate) {
  const dir = new THREE.Vector3(0.9, 0.35, 1.1).normalize(), tgt = new THREE.Vector3(0, 0.55, 0);
  const distance = matchMedia('(max-width: 760px)').matches ? 5 : 4.2;
  if (animate) flyTo(tgt, distance, dir);
  else { tween = null; camera.position.copy(tgt).addScaledVector(dir, distance); controls.target.copy(tgt); controls.update(); syncSlider(); }
}
function syncSlider() { zoom.value = 1 - (camera.position.distanceTo(controls.target) - minD) / (maxD - minD); }
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

/* ---------- UI ---------- */
function bindUI() {
  const list = $('.pv-list', modal);
  list.innerHTML = PARTS.map(p => `<li><button type="button" data-id="${p.id}">${p.label}</button></li>`).join('');
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (b && partMeshes) select(b.dataset.id); });
  $('.pv-search input', modal).addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    $$('.pv-list li').forEach((li, i) => li.hidden = !!q && !(PARTS[i].label + ' ' + PARTS[i].keywords).toLowerCase().includes(q));
  });
  zoom.addEventListener('input', () => {
    const d = maxD - zoom.value * (maxD - minD), dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, d);
  });
  $('.pv-reset', modal).addEventListener('click', () => select('all'));
}

/* ---------- loop ---------- */
const v = new THREE.Vector3();
function loop() {
  if (!running) return; raf = requestAnimationFrame(loop);
  if (tween) {
    const k = Math.min(1, (performance.now() - tween.t0) / tween.d), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.g0, tween.g1, e);
    if (k === 1) tween = null;
  }
  controls.update(); updateMaterials();
  if (labelAnchor && !tween) {
    v.copy(labelAnchor).project(camera);
    label.style.display = v.z < 1 ? 'flex' : 'none';
    label.style.left = ((v.x * .5 + .5) * stage.clientWidth) + 'px'; label.style.top = ((-v.y * .5 + .5) * stage.clientHeight) + 'px';
  } else label.style.display = 'none';
  renderer.render(scene, camera);
}
