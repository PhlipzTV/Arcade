// "Backen": macht die Welt schneller und plastischer.
//
// Die Halle + Stadt bestehen aus ~1800 Einzelteilen. Jedes Teil kostet die Grafikkarte
// einen eigenen Zeichen-Auftrag – auf dem Handy ruckelt das. Hier werden alle Teile,
// die sich nie bewegen, zu wenigen großen Teilen zusammengeklebt (pro Material + Gegend eins).
//
// Nebenbei bekommen einfarbige Flächen eine feste Licht-Schattierung (oben hell,
// Seiten dunkler, unten am Boden etwas Schatten). Das kostet beim Spielen nichts,
// sieht aber viel weniger "flach 2D" aus.
//
// Was sich bewegt, wird vorher durch ein kurzes Probe-Abspielen erkannt (simulate)
// und bleibt einzeln. Zusätzlich kann man Dinge von Hand schützen:
//   obj.userData.dynamic = true   → Objekt (mit allem darin) wird nie verklebt
//   figur.userData.bakeable = true → Figur steht immer still, darf verklebt werden
//   mat.userData.live = true      → Material wird später im Code verändert (Farbe, Bild …)
//
// Matte Flächen (Lambert-Material: Wände, Boden, Bäume draußen …) bekommen das Himmels- und
// Mondlicht einmal fest ausgerechnet und werden dann zum einfachsten Material (MeshBasic).
// Sieht gleich aus, nur die echten Lampen (Tür, Laden, Halle) wirken dort nicht mehr –
// dafür muss die Grafikkarte pro Bildpunkt kaum noch rechnen.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELL = 36;                                   // Gegend-Größe in Metern (für Sichtbarkeits-Test)
const LIGHT = new THREE.Vector3(0.3, 0.85, 0.43).normalize();

function protectedObj(o) {
  for (let p = o; p; p = p.parent) {
    if (p.userData?.dynamic || (p.userData?.rig && !p.userData.bakeable)) return true;
    if (!p.visible) return true;                    // gerade unsichtbar → lieber nicht anfassen
  }
  return false;
}

function matState(m) {
  return [m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.opacity, m.map?.uuid, m.visible].join('|');
}

// leuchtende Neonfarbe? (die soll nicht abgedunkelt werden)
const hsl = {};
function glows(m) {
  if (!m.color) return true;
  m.color.getHSL(hsl);
  return (hsl.s > 0.5 && hsl.l > 0.4) || hsl.l > 0.82;
}

// festes Licht aus Himmel, Mond und Grundhelligkeit (wie es Lambert auch rechnen würde)
function fixedLight(scene) {
  const hemis = [], dirs = [], amb = new THREE.Color(0, 0, 0);
  scene.traverseVisible((o) => {
    if (o.isHemisphereLight) hemis.push(o);
    if (o.isDirectionalLight) dirs.push({ c: o.color.clone().multiplyScalar(o.intensity), d: o.position.clone().sub(o.target.position).normalize() });
    if (o.isAmbientLight) amb.add(o.color.clone().multiplyScalar(o.intensity));
  });
  const sky = new THREE.Color(), out = new THREE.Color();
  return (n) => {
    out.copy(amb);
    for (const h of hemis) out.add(sky.copy(h.groundColor).lerp(h.color, 0.5 * n.y + 0.5).multiplyScalar(h.intensity));
    for (const { c, d } of dirs) out.add(sky.copy(c).multiplyScalar(Math.max(0, n.dot(d))));
    return out.multiplyScalar(1 / Math.PI);
  };
}
const flatLit = (m) => m.isMeshLambertMaterial && !m.userData.live && !(m.emissive && m.emissive.getHex() !== 0) && !m.emissiveMap && !m.lightMap;
function basicFrom(m, vertexColors) {
  return new THREE.MeshBasicMaterial({
    map: m.map, color: m.color, vertexColors, alphaTest: m.alphaTest, side: m.side, transparent: m.transparent,
    opacity: m.opacity, depthWrite: m.depthWrite, fog: m.fog, toneMapped: m.toneMapped,
  });
}

function matKey(m) {
  return [
    m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness,
    m.opacity, m.transparent, m.side, m.blending, m.depthWrite, m.depthTest, m.map?.uuid, m.toneMapped, m.wireframe,
  ].join('|');
}

/**
 * @param {THREE.Scene} scene
 * @param {(i:number) => void} simulate  wird `steps`-mal aufgerufen (ein Bild weiter)
 */
// split(box): optional, gibt für ein Teil eine "Zone" zurück (z. B. drinnen/draußen) – Teile aus
// verschiedenen Zonen werden nie zusammengeklebt (wichtig für portal.js)
export function bakeStatic(scene, simulate, steps = 200, split = null) {
  scene.updateMatrixWorld(true);
  const light = fixedLight(scene);
  // ---- 1. Probe-Abspielen: was bewegt sich, welche Materialien ändern sich? ----
  const meshes = [];
  scene.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.renderOrder === 0 && !protectedObj(o)) meshes.push(o);
  });
  // Teile mit mehreren Materialien (z. B. Kiste mit Bild vorne) werden pro Material zerlegt
  const parts = [];
  for (const m of meshes) {
    if (!Array.isArray(m.material)) { parts.push({ m, mat: m.material, range: null }); continue; }
    const g = m.geometry;
    if (!g.groups.length) continue;
    for (const gr of g.groups) if (m.material[gr.materialIndex]) parts.push({ m, mat: m.material[gr.materialIndex], range: gr });
  }
  const mats = new Set(parts.map((x) => x.mat));
  const m0 = new Map(meshes.map((m) => [m, m.matrixWorld.clone()]));
  const s0 = new Map([...mats].map((m) => [m, matState(m)]));
  const moving = new Set();
  const live = new Set([...mats].filter((m) => m.userData.live));
  for (let i = 0; i < steps; i++) {
    simulate(i);
    scene.updateMatrixWorld(true);
    for (const m of meshes) {
      if (moving.has(m)) continue;
      if (!m.matrixWorld.equals(m0.get(m))) { moving.add(m); continue; }
      for (let p = m; p; p = p.parent) if (!p.visible) { moving.add(m); break; }
    }
    for (const mt of mats) if (!live.has(mt) && matState(mt) !== s0.get(mt)) live.add(mt);
  }

  // ---- 2. Gruppen bilden: gleiches Material (bzw. gleich aussehend) + gleiche Gegend ----
  const shared = new Map();       // Aussehen → ein gemeinsames Material
  const groups = new Map();
  const box = new THREE.Box3();
  const c = new THREE.Vector3();
  for (const { m, mat: mat0, range } of parts) {
    if (moving.has(m)) continue;
    let mat = mat0;
    let shade = false;
    if (!live.has(mat)) {
      shade = mat.isMeshBasicMaterial && !mat.transparent && !glows(mat) ? 'basic' : flatLit(mat) ? 'lit' : false;
      const k = matKey(mat) + '|' + shade;
      if (!shared.has(k)) {
        let copy = mat;
        if (shade === 'basic') { copy = mat.clone(); copy.vertexColors = true; }
        if (shade === 'lit') copy = basicFrom(mat, true);
        shared.set(k, copy);
      }
      mat = shared.get(k);
    }
    box.setFromObject(m).getCenter(c);
    const key = mat.uuid + '@' + Math.floor(c.x / CELL) + ',' + Math.floor(c.z / CELL) + (split ? '@' + split(box) : '');
    if (!groups.has(key)) groups.set(key, { mat, shade, list: [] });
    groups.get(key).list.push({ m, range });
  }

  // ---- 3. zusammenkleben ----
  const n = new THREE.Vector3();
  let before = 0, after = 0;
  for (const { mat, shade, list } of groups.values()) {
    const geos = [];
    for (const { m, range } of list) {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (range) {                                   // nur das Stück für dieses Material
        const sub = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'uv']) {
          const a = g.attributes[name]; if (!a) continue;
          const sz = a.itemSize;
          sub.setAttribute(name, new THREE.BufferAttribute(a.array.slice(range.start * sz, (range.start + range.count) * sz), sz));
        }
        g.dispose(); g = sub;
      }
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups();
      g.applyMatrix4(m.matrixWorld);
      if (shade === 'lit') {
        const nor = g.attributes.normal, col = new Float32Array(nor.count * 3);
        for (let i = 0; i < nor.count; i++) light(n.fromBufferAttribute(nor, i).normalize()).toArray(col, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      } else if (shade) {
        const pos = g.attributes.position, nor = g.attributes.normal;
        const col = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          n.fromBufferAttribute(nor, i).normalize();
          let k = 0.52 + 0.48 * Math.max(0, n.dot(LIGHT));
          // Seitenflächen werden zum Boden hin dunkler (wie Schatten in Ecken)
          if (Math.abs(n.y) < 0.5) k *= 0.62 + 0.38 * Math.min(1, Math.max(0, pos.getY(i) / 1.4));
          col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;               // passt nicht zusammen → einzeln lassen
    merged.computeBoundingSphere();
    const big = new THREE.Mesh(merged, mat);
    big.matrixAutoUpdate = false;
    scene.add(big);
    for (const { m } of list) if (m.parent) { m.removeFromParent(); before++; }
    after++;
  }
  // Blätter & Co. (viele gleiche Teile auf einmal): ein Durchschnitts-Licht in die Farbe rechnen
  const avg = new THREE.Color(), dirs = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
  scene.traverse((o) => {
    if (!o.isInstancedMesh || !flatLit(o.material) || live.has(o.material)) return;
    avg.setRGB(0, 0, 0);
    for (const d of dirs) avg.add(light(n.set(...d)));
    const m = basicFrom(o.material, false);
    m.color = o.material.color.clone().multiply(avg.multiplyScalar(1 / dirs.length));
    o.material = m;
  });
  return { before, after, moving: moving.size };
}
