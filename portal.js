// Blick durch die Tür ("Portal"): Die Halle hat keine Fenster – von drinnen sieht man draußen
// nur das, was durch die Eingangstür passt, und von draußen von der Halle nur das, was hinter der Tür liegt.
// Alles andere wird gar nicht erst gemalt. Das spart drinnen über die Hälfte der Zeichen-Aufträge.
//
// Versteckt wird über "Ebenen" (layers), nicht über visible – so kommt es nicht dem Code in die Quere,
// der selbst Dinge ein- und ausblendet (Münzen, Tür, eigene Figur …).

import * as THREE from 'three';

export function createPortal(scene, hall) {
  const { w, d, h, wall: t, doorW, doorH } = hall;
  const FRONT = d / 2, FACADE = d / 2 + t;
  const inner = new THREE.Box3(new THREE.Vector3(-w / 2, -1, -d / 2), new THREE.Vector3(w / 2, h + 0.3, d / 2));
  const outer = inner.clone().expandByScalar(t + 0.05);
  // (Größe + Lage wird jedes Bild neu bestimmt – auch Figuren und Autos, die sich bewegen, passen also)
  const list = [];
  scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isSprite)) return;
    list.push({ o, mask: o.layers.mask });
  });

  const s = new THREE.Sphere(), planes = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()];
  const tmp = new THREE.Box3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), cam = new THREE.Vector3();
  function worldSphere(o) {
    if (o.isSprite) { s.center.setFromMatrixPosition(o.matrixWorld); s.radius = Math.max(o.scale.x, o.scale.y); return s; }
    const bs = o.isInstancedMesh ? (o.boundingSphere ?? (o.computeBoundingSphere(), o.boundingSphere)) : (o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere));
    return s.copy(bs).applyMatrix4(o.matrixWorld);
  }
  // 4 Flächen durch Kamera und Türkanten (bei z = zDoor); innen = sichtbar
  function doorPlanes(zDoor) {
    const x0 = -doorW / 2, x1 = doorW / 2;
    const corners = [[x0, 0], [x1, 0], [x1, doorH], [x0, doorH]];
    mid.set(0, doorH / 2, zDoor);
    for (let i = 0; i < 4; i++) {
      a.set(corners[i][0], corners[i][1], zDoor);
      b.set(corners[(i + 1) % 4][0], corners[(i + 1) % 4][1], zDoor);
      planes[i].setFromCoplanarPoints(cam, a, b);
      if (planes[i].distanceToPoint(mid) < 0) planes[i].negate();
    }
  }
  const through = (sp) => planes.every((p) => p.distanceToPoint(sp.center) > -sp.radius);

  // vor jedem Bild aufrufen
  return function update(camera) {
    cam.setFromMatrixPosition(camera.matrixWorld);
    const inDoorGap = Math.abs(cam.x) < doorW / 2 + 0.05 && cam.z >= FRONT - 0.05 && cam.z <= FACADE + 0.05;
    let mode = 'all';
    if (!inDoorGap && inner.containsPoint(cam)) { mode = 'in'; doorPlanes(FRONT); }
    else if (!inDoorGap && !outer.containsPoint(cam)) { mode = 'out'; if (cam.z > FACADE) doorPlanes(FACADE); else mode = 'outBlind'; }
    for (const e of list) {
      const { o } = e;
      let show = true;
      if (mode !== 'all') {
        const sp = worldSphere(o);
        const isIn = inner.containsPoint(sp.center) && sp.radius < 40 && outer.containsBox(tmp.set(a.copy(sp.center).subScalar(sp.radius), b.copy(sp.center).addScalar(sp.radius)));
        const isOut = !isIn && !outer.intersectsSphere(sp);
        if (mode === 'in' && isOut) show = through(sp);
        if (mode === 'out' && isIn) show = through(sp);
        if (mode === 'outBlind' && isIn) show = false;
      }
      o.layers.mask = show ? e.mask : 0;
    }
  };
}
