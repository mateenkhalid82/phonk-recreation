import * as THREE from 'three';
import { COLORS, spots } from './models.js';

// The crew: one-piece gumdrops with a plus peg, wide-apart eyes and mittens that float beside them.
const LOOKS = [
  { color: 'butter', tall: 2.6, wide: 1.25, extra: 'sprout' },
  { color: 'pink', tall: 3.1, wide: 1.05, extra: 'glasses' },
  { color: 'sky', tall: 2.3, wide: 1.45, extra: 'scarf' },
  { color: 'tangerine', tall: 3.7, wide: 1.1, extra: 'tash' },
  { color: 'lime', tall: 2.8, wide: 1.3, extra: 'bobbles' },
];

export function createCrew(makePlastic) {
  const group = new THREE.Group(), paint = {};
  const mat = (c) => (paint[c] ??= Object.assign(makePlastic(), { color: new THREE.Color(COLORS[c]) }));
  const ball = new THREE.SphereGeometry(1, 24, 18), ring = new THREE.TorusGeometry(1, 0.2, 10, 28);
  const part = (parent, geo, c, [x, y, z], [sx, sy, sz] = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geo, mat(c));
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const crew = LOOKS.map((look, i) => {
    const { tall: h, wide: w, color, extra } = look, root = new THREE.Group(), body = new THREE.Group();
    root.position.set(...spots[i]); root.add(body); group.add(root);
    const outline = [[0, 0.3], [0.8, 0.3], [0.98, 0.45], [1, 0.75], [0.9, h * 0.6], [0.7, h * 0.86], [0.42, h * 0.98], [0, h]];
    const curve = new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x * w, y)));
    part(body, new THREE.LatheGeometry(curve.getPoints(36).map((v) => v.setX(Math.max(0, v.x))), 40), color, [0, 0, 0]);
    part(body, new THREE.BoxGeometry(0.62, 0.42, 0.22), color, [0, h + 0.08, 0]);
    part(body, new THREE.BoxGeometry(0.22, 0.42, 0.62), color, [0, h + 0.08, 0]);
    const eyeY = h * 0.66, front = w * 0.78;
    const pupils = [-1, 1].map((s) => {
      part(body, ball, 'white', [s * 0.42 * w, eyeY, front], [0.3, 0.34, 0.16]);
      return part(body, ball, 'ink', [s * 0.42 * w, eyeY, front + 0.13], [0.14, 0.17, 0.07]);
    });
    part(body, new THREE.TorusGeometry(0.2, 0.05, 8, 20, Math.PI), 'ink', [0, eyeY - 0.38, front + 0.12]).rotation.z = Math.PI;
    const mitts = [-1, 1].map((s) => part(body, ball, color, [s * (w + 0.42), h * 0.36, 0.25], [0.3, 0.36, 0.3]));
    const feet = [-1, 1].map((s) => part(root, ball, 'ink', [s * w * 0.48, 0.18, 0.25], [0.4, 0.2, 0.55]));
    if (extra === 'sprout') for (const s of [-1, 1]) part(body, ball, 'mint', [s * 0.3, h + 0.5, 0], [0.34, 0.1, 0.18]).rotation.z = s * 0.5;
    if (extra === 'glasses') for (const s of [-1, 1]) part(body, ring, 'grape', [s * 0.42 * w, eyeY, front + 0.12], [0.4, 0.4, 0.3]);
    if (extra === 'scarf') { part(body, ring, 'pink', [0, h * 0.4, 0], [w * 1.0, w * 1.0, 1.4]).rotation.x = Math.PI / 2; part(body, ball, 'pink', [w * 0.5, h * 0.24, w * 0.95], [0.2, 0.42, 0.12]); }
    if (extra === 'tash') for (const s of [-1, 1]) part(body, ball, 'ink', [s * 0.24, eyeY - 0.32, front + 0.2], [0.3, 0.11, 0.1]).rotation.z = -s * 0.35;
    if (extra === 'bobbles') for (const y of [0.2, 0.36]) part(body, ball, 'grape', [0, h * y, w * 1.0], [0.13, 0.13, 0.08]);
    return { root, body, pupils, mitts, feet, eyeY, base: spots[i][1], y: 0, v: 0, wave: 0, show: 0 };
  });

  const seen = new THREE.Vector3();
  return {
    group,
    hop(i) {
      crew.forEach((m, k) => { if (i === undefined || i === k) { m.v = 7.5 + k * 0.3; m.wave = i === k ? 1.6 : 0.8; } });
    },
    update(near, pointer, camera, time, dt, calm) {
      group.visible = near > 0;
      if (!group.visible) return;
      crew.forEach((m, i) => {
        // they pop up one after another once the plinths are standing
        const want = near > 0.62 + i * 0.05 ? 1 : 0;
        if (want && m.show < 0.05 && !calm) m.v = 7;
        m.show = calm ? want : m.show + (want - m.show) * (1 - Math.exp(-dt * 11));
        m.v -= 26 * dt; m.y += m.v * dt;
        if (m.y < 0) { m.y = 0; m.v = m.v < -4 && !calm ? -m.v * 0.3 : 0; }
        if (calm) m.y = 0;
        m.wave = Math.max(0, m.wave - dt);
        m.root.position.y = m.base + m.y;
        const squash = Math.max(-0.16, Math.min(0.16, m.v * 0.014));
        m.root.scale.set(m.show * (1 - squash), m.show * (1 + squash) || 0.001, m.show * (1 - squash));
        m.body.getWorldPosition(seen).project(camera);
        const dx = pointer.inside ? Math.max(-1, Math.min(1, (pointer.x - seen.x) * 2.2)) : 0;
        const dy = pointer.inside ? Math.max(-1, Math.min(1, (pointer.y - seen.y - 0.15) * 2.2)) : 0;
        m.pupils.forEach((p, k) => {
          p.position.x += ((k ? 1 : -1) * 0.42 * LOOKS[i].wide + dx * 0.13 - p.position.x) * 0.25;
          p.position.y += (m.eyeY + dy * 0.14 - p.position.y) * 0.25;
          p.scale.y = !calm && (time * 0.6 + i * 1.7) % 3 < 0.07 ? 0.02 : 0.17;
        });
        m.body.rotation.y += (dx * 0.5 - m.body.rotation.y) * 0.12;
        m.body.rotation.z = calm ? 0 : Math.sin(time * 1.6 + i) * 0.03;
        m.mitts.forEach((g, k) => { g.position.y = LOOKS[i].tall * 0.36 + (calm ? 0 : Math.sin(time * 2 + i + k) * 0.06) + (k && m.wave > 0 ? 1.1 + Math.sin(time * 16) * 0.25 : 0); });
      });
    },
  };
}
