// Geld in der Welt: glitzernde Münzen zum Aufsammeln + Leuchtstrahl fürs Pizza-Ausliefern.

import * as THREE from 'three';
import { canvasTex } from './build.js';

// weicher Lichtfleck (für Glühen um Münzen und Lampen)
let glowTex = null;
export function glowTexture() {
  glowTex ??= canvasTex(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.3, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  });
  return glowTex;
}
export function glowSprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  s.scale.setScalar(size);
  return s;
}

// ----------------------------------------------------------------------
//  Münzen: liegen an festen Stellen, verschwinden beim Drüberlaufen und wachsen nach
//  points = [{ x, z, value? }]   value 5 = große Goldmünze
// ----------------------------------------------------------------------
export function createCoins(scene, points) {
  const geo = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20);
  geo.rotateX(Math.PI / 2);                     // steht aufrecht
  const faceTex = canvasTex(64, 64, (g, w) => {
    g.fillStyle = '#ffcf33'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#e0a800';
    g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('$', w / 2, w / 2 + 2);
  });
  const edge = new THREE.MeshBasicMaterial({ color: 0xd9a400 });
  const face = new THREE.MeshBasicMaterial({ map: faceTex });
  const mats = [edge, face, face];               // Zylinder: Mantel, Deckel, Boden

  const coins = points.map((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, 0.55, p.z);
    const big = (p.value || 1) > 1;
    const m = new THREE.Mesh(geo, mats);
    if (big) m.scale.setScalar(1.6);
    g.add(m);
    g.add(glowSprite(0xffc61a, big ? 1.6 : 1.1, 0.55));
    scene.add(g);
    return { g, value: p.value || 1, respawn: 0, phase: Math.random() * 6 };
  });

  return {
    // Münzen, die gerade da liegen (für die Karte)
    visible: () => coins.filter((c) => c.respawn <= 0).map((c) => ({ x: c.g.position.x, z: c.g.position.z, value: c.value })),
    // alle sofort nachwachsen lassen (Ausschlafen in der Wohnung)
    respawnAll() { for (const c of coins) if (c.respawn > 0) { c.respawn = 0; c.g.visible = true; } },
    // gibt zurück, wie viele Münzen man gerade aufgesammelt hat
    update(t, dt, player, reach = 0.75) {   // reach: Einsammel-Abstand (Münz-Magnet = größer)
      let got = 0;
      for (const c of coins) {
        if (c.respawn > 0) {
          c.respawn -= dt;
          if (c.respawn <= 0) c.g.visible = true;
          continue;
        }
        c.g.rotation.y = t * 2.5 + c.phase;
        c.g.position.y = 0.55 + Math.sin(t * 3 + c.phase) * 0.08;
        if (Math.hypot(player.x - c.g.position.x, player.z - c.g.position.z) < reach) {
          got += c.value;
          c.g.visible = false;
          c.respawn = 180 + Math.random() * 120;     // wächst erst nach 3–5 Minuten nach
        }
      }
      return got;
    },
  };
}

// ----------------------------------------------------------------------
//  Leuchtstrahl + Pizza-Schild über dem Lieferziel
// ----------------------------------------------------------------------
export function createBeacon(scene) {
  const g = new THREE.Group();
  g.visible = false;
  g.userData.dynamic = true;
  scene.add(g);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.9, 40, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.y = 20;
  g.add(beam);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.15, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(128, 128, (c, w) => {
      c.font = '96px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🍕', w / 2, w / 2 + 6);
    }),
    transparent: true, depthTest: false,
  }));
  icon.scale.setScalar(1.4);
  icon.position.y = 3.2;
  icon.renderOrder = 10;
  g.add(icon);
  return {
    show(x, z) { g.position.set(x, 0, z); g.visible = true; },
    hide() { g.visible = false; },
    update(t) {
      if (!g.visible) return;
      icon.position.y = 3.2 + Math.sin(t * 3) * 0.25;
      ring.scale.setScalar(1 + (t % 1) * 0.4);
      ring.material.opacity = 0.9 - (t % 1) * 0.8;
    },
  };
}
