// Das Schau-Regal: ein kleiner, schön beleuchteter 3D-Raum mit einem langen Regal.
// Jeder Artikel steht auf einem eigenen Sockel – mit ◀ ▶ (oder A/D, Wischen) fährt die
// Kamera von einem Artikel zum nächsten, mit Leertaste/Enter kauft (oder zieht) man ihn.
// Klamotten werden an einer Puppe gezeigt, damit man sie vorher "anprobieren" kann.
//
// Benutzt für: Läden, Preis-Theke (mit geheimen Preisen), Kleiderschrank, Regal in der Wohnung.
//
// open({
//   title, color,                   – Überschrift + Akzentfarbe
//   wallet: () => 'COINS 12',       – oben rechts
//   items: [{
//     name, desc,                   – Text im Infofeld (desc darf Deutsch sein, HTML-Panel)
//     price: '12 COINS',            – Preis-Text (oder '')
//     model: () => Object3D,        – das 3D-Modell
//     avatar: true,                 – Modell ist eine ganze Figur (größerer Platz)
//     locked: true,                 – geheim: nur Umriss, Name ???
//     state: () => ({ label, badge }) – label = Text auf dem Knopf (null = kein Knopf), badge = kleiner Hinweis
//     action: () => ({ ok, msg, close, rebuild }) – beim Drücken
//   }],
//   start: 0,                       – bei welchem Artikel anfangen
//   onClose,
// })

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvasTex, SIGN } from './build.js';

const GAP = 1.15;          // Abstand der Sockel
const GAP_AVATAR = 1.5;

export function createShowcase(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060c);
  scene.fog = new THREE.Fog(0x07060c, 4, 11);
  // Spiegelung für Metall/Chrom (sonst wirkt Metall schwarz)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 40);

  scene.add(new THREE.HemisphereLight(0xb8c0ff, 0x120a18, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(1.5, 3, 3);
  scene.add(key);
  const accent = new THREE.PointLight(0xff2d95, 6, 4, 1.5);
  scene.add(accent);
  const rim = new THREE.PointLight(0x00e1ff, 4, 4, 1.5);
  scene.add(rim);

  // Raum: Boden mit Glanz, Rückwand mit feinen Paneelen
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 12), new THREE.MeshStandardMaterial({ color: 0x0c0b12, roughness: 0.25, metalness: 0.6, envMapIntensity: 0.12 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const wallTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0d0b14'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h);
    g.fillRect(0, 170, w, 2);
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(30, 2);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 6), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8, envMapIntensity: 0.05 }));
  wall.position.set(0, 3, -1.1);
  scene.add(wall);

  const shelfGroup = new THREE.Group();
  scene.add(shelfGroup);
  const slots = [];               // { x, holder, model, item, ring }
  let cfg = null;
  let index = 0;
  let camX = 0;
  let accentColor = new THREE.Color();

  // ---------- HTML-Infofeld ----------
  const el = document.createElement('div');
  el.id = 'showcase';
  el.className = 'hidden';
  el.innerHTML = `
    <div class="sc-top"><span class="sc-title"></span><span class="sc-wallet"></span><button class="sc-close" aria-label="Schließen">Schließen · Esc</button></div>
    <div class="sc-panel">
      <button class="sc-nav sc-prev" aria-label="Zurück">◀</button>
      <div class="sc-info">
        <div class="sc-count"></div>
        <div class="sc-name"></div>
        <div class="sc-desc"></div>
        <div class="sc-row"><span class="sc-price"></span><span class="sc-badge"></span></div>
        <div class="sc-msg"></div>
      </div>
      <button class="sc-nav sc-next" aria-label="Weiter">▶</button>
    </div>
    <button class="sc-act"></button>
    <div class="sc-help">◀ ▶ blättern · Leertaste wählen · Esc zurück</div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const ui = {
    title: $('.sc-title'), wallet: $('.sc-wallet'), count: $('.sc-count'), name: $('.sc-name'), desc: $('.sc-desc'),
    price: $('.sc-price'), badge: $('.sc-badge'), msg: $('.sc-msg'), act: $('.sc-act'),
  };
  $('.sc-prev').addEventListener('click', () => go(-1));
  $('.sc-next').addEventListener('click', () => go(1));
  ui.act.addEventListener('click', () => act());
  let closeHandler = () => {};
  if (document.body.classList.contains('touch')) $('.sc-close').textContent = '✕';
  $('.sc-close').addEventListener('click', () => closeHandler());
  // Wischen (Handy)
  let sx = null;
  el.addEventListener('touchstart', (e) => { if (e.target.closest('button')) return; sx = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    sx = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  });

  function onKey(e) {
    if (!cfg) return;
    if (['ArrowLeft', 'KeyA'].includes(e.code)) { go(-1); e.preventDefault(); }
    if (['ArrowRight', 'KeyD'].includes(e.code)) { go(1); e.preventDefault(); }
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { act(); e.preventDefault(); }
  }

  // ---------- Regal bauen ----------
  const disposeTree = (o) => o.traverse((m) => { if (m.isMesh && !m.userData.keep) m.geometry.dispose(); });
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x16141e, roughness: 0.35, metalness: 0.5, envMapIntensity: 0.25 });
  const pedMat = new THREE.MeshStandardMaterial({ color: 0x1b1924, roughness: 0.3, metalness: 0.7, envMapIntensity: 0.25 });
  const silhouette = new THREE.MeshBasicMaterial({ color: 0x040306 });
  const qTex = canvasTex(128, 128, (g, w) => {
    g.font = `800 96px ${SIGN}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#8a3dff'; g.shadowBlur = 20; g.fillStyle = '#c9a8ff'; g.fillText('?', w / 2, w / 2 + 6);
  });

  function fit(model, avatar) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const target = avatar ? 1.15 : 0.42;
    const k = avatar ? target / size.y : target / Math.max(size.y, size.x * 0.75, size.z * 0.75, 0.001);
    model.scale.multiplyScalar(k);
    const b2 = new THREE.Box3().setFromObject(model);
    model.position.y -= b2.min.y;
  }

  function build() {
    while (shelfGroup.children.length) { const c = shelfGroup.children[0]; disposeTree(c); shelfGroup.remove(c); }
    slots.length = 0;
    let x = 0;
    cfg.items.forEach((item, i) => {
      const gap = item.avatar ? GAP_AVATAR : GAP;
      if (i > 0) x += (gap + (cfg.items[i - 1].avatar ? GAP_AVATAR : GAP)) / 2;
      const holder = new THREE.Group();
      holder.position.set(x, 0, 0);
      shelfGroup.add(holder);
      const top = item.avatar ? 0.12 : 0.85;
      // Sockel mit leuchtendem Ring
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(item.avatar ? 0.42 : 0.26, item.avatar ? 0.46 : 0.22, top, 32), pedMat);
      ped.position.y = top / 2;
      holder.add(ped);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(item.avatar ? 0.43 : 0.265, 0.008, 6, 48), new THREE.MeshBasicMaterial({ color: accentColor }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = top + 0.004;
      holder.add(ring);
      const model = item.model();
      fit(model, item.avatar);
      if (item.locked) model.traverse((o) => { if (o.isMesh) o.material = silhouette; });
      const spin = new THREE.Group();
      spin.position.y = top + 0.01;
      spin.add(model);
      holder.add(spin);
      if (item.locked) {
        const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, transparent: true, depthWrite: false }));
        q.scale.setScalar(0.32);
        q.position.y = top + 0.75;
        holder.add(q);
      }
      slots.push({ x, holder, spin, ring, item });
    });
    // langes Brett hinter den Sockeln
    const len = x + 3;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.5), plankMat);
    plank.position.set(x / 2, 1.85, -0.85);
    shelfGroup.add(plank);
    const led = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: accentColor }));
    led.position.set(x / 2, 1.82, -0.6);
    shelfGroup.add(led);
  }

  function refresh(msg, ok) {
    const s = slots[index];
    if (!s) return;
    const it = s.item;
    const st = it.state ? it.state() : { label: null };
    ui.count.textContent = `${index + 1} / ${slots.length}`;
    ui.name.textContent = it.locked ? '???' : it.name;
    ui.desc.textContent = it.desc || '';
    ui.price.textContent = it.price || '';
    ui.badge.textContent = st.badge || '';
    ui.badge.classList.toggle('hidden', !st.badge);
    ui.act.textContent = st.label || '';
    ui.act.classList.toggle('hidden', !st.label);
    ui.wallet.textContent = cfg.wallet ? cfg.wallet() : '';
    ui.msg.textContent = msg || '';
    ui.msg.className = 'sc-msg' + (msg ? (ok ? ' ok' : ' bad') : '');
    $('.sc-prev').disabled = index === 0;
    $('.sc-next').disabled = index === slots.length - 1;
  }

  function go(d) {
    const n = Math.max(0, Math.min(slots.length - 1, index + d));
    if (n === index) return;
    index = n;
    cfg.sound?.(660 + index * 20, 0.04, 'triangle', 0.04);
    refresh();
  }

  function act() {
    const s = slots[index];
    if (!s?.item.action) return;
    const st = s.item.state ? s.item.state() : {};
    if (!st.label) return;
    const r = s.item.action() || {};
    if (r.rebuild) {
      // Inhalt hat sich verändert (z. B. neue Klamotte an der Puppe): Regal neu, Platz behalten
      const keep = index;
      if (typeof r.rebuild === 'function') cfg.items = r.rebuild();
      build();
      index = Math.min(keep, slots.length - 1);
    }
    refresh(r.msg, r.ok);
    if (r.close) setTimeout(() => closeHandler(), 650);
  }

  return {
    get active() { return !!cfg; },
    open(c, onClose) {
      cfg = c;
      closeHandler = onClose;
      accentColor = new THREE.Color(c.color || '#ff2d95');
      accent.color.copy(accentColor);
      el.style.setProperty('--accent', c.color || '#ff2d95');
      ui.title.textContent = c.title;
      build();
      index = Math.max(0, Math.min(slots.length - 1, c.start || 0));
      camX = slots[index]?.x || 0;
      el.classList.remove('hidden');
      window.addEventListener('keydown', onKey);
      refresh();
    },
    close() {
      if (!cfg) return;
      window.removeEventListener('keydown', onKey);
      el.classList.add('hidden');
      while (shelfGroup.children.length) { const c = shelfGroup.children[0]; disposeTree(c); shelfGroup.remove(c); }
      slots.length = 0;
      cfg = null;
    },
    render(dt) {
      if (!cfg) return;
      const s = slots[index];
      camX += ((s?.x || 0) - camX) * Math.min(1, dt * 6);
      const av = s?.item.avatar;
      const aspect = window.innerWidth / window.innerHeight;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? 52 : 38;
      // Bild verschieben, damit das Infofeld den Artikel nicht verdeckt:
      // Handy quer → Artikel nach rechts, hochkant → Artikel etwas nach oben
      const W = window.innerWidth, H = window.innerHeight;
      if (H < 500 && aspect > 1) camera.setViewOffset(W, H, -W * 0.2, 0, W, H);
      else if (aspect < 1) camera.setViewOffset(W, H, 0, H * 0.1, W, H);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      const dist = (av ? 3.0 : 2.4) * (aspect < 1 ? 1.15 : 1);
      // Kamera leicht über dem Artikel, Bild etwas nach oben versetzt (unten liegt das Infofeld)
      camera.position.set(camX, av ? 1.35 : 1.45, dist);
      camera.lookAt(camX, av ? 0.85 : 0.95, 0);
      accent.position.set(camX + 0.8, 1.9, 1.2);
      rim.position.set(camX - 1.2, 1.6, -0.4);
      for (const sl of slots) {
        const cur = sl === s;
        sl.spin.rotation.y += dt * (cur ? 0.9 : 0.15);
        sl.ring.material.color.copy(accentColor).multiplyScalar(cur ? 1 : 0.25);
      }
      renderer.render(scene, camera);
    },
  };
}
