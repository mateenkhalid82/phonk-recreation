import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS, bounds, random, stepsOf } from './models.js';
import { createCrew } from './crew.js';

const color = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, new THREE.Color(v)]));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// One block: a soft cube with a plus-shaped peg. The peg hides inside the block above it.
const blockGeometry = mergeGeometries([
  new RoundedBoxGeometry(0.98, 0.98, 0.98, 2, 0.1),
  new RoundedBoxGeometry(0.62, 0.3, 0.22, 1, 0.05).translate(0, 0.54, 0),
  new RoundedBoxGeometry(0.22, 0.3, 0.62, 1, 0.05).translate(0, 0.54, 0),
]);
const plastic = () => new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.75 });

function light(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const sun = new THREE.DirectionalLight('#fff', 2.1);
  sun.position.set(-9, 18, 16);
  scene.add(sun, sun.target);
  return sun;
}

export const FRAMES = 12;

// Photographs each set from 12 angles into a filmstrip canvas, which the shop scrubs with the pointer.
export async function photograph(sets, onStrip) {
  const px = 300;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(px, px, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  light(scene, renderer);
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 200);
  const material = plastic(), m = new THREE.Matrix4();
  for (const set of sets) {
    const mesh = new THREE.InstancedMesh(blockGeometry, material, set.cells.length);
    set.cells.forEach(([x, y, z, c], i) => { mesh.setMatrixAt(i, m.makeTranslation(x, y, z)); mesh.setColorAt(i, color[c]); });
    scene.add(mesh);
    const [[x0, x1], [y0, y1], [z0, z1]] = bounds(set.cells);
    const far = Math.max(y1 - y0, Math.hypot(x1 - x0, z1 - z0) * 0.92) * 2.85;
    camera.position.set(0, far * 0.3, far);
    camera.lookAt(0, 0, 0);
    const strip = document.createElement('canvas');
    strip.width = px * FRAMES; strip.height = px;
    const ctx = strip.getContext('2d');
    for (let f = 0; f < FRAMES; f++) {
      mesh.rotation.y = -0.5 + (f / FRAMES) * Math.PI * 2;
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, f * px, 0);
    }
    scene.remove(mesh); mesh.dispose();
    onStrip(set.id, strip);
    await new Promise((r) => setTimeout(r)); // let the page breathe between sets
  }
  renderer.dispose(); renderer.forceContextLoss();
}

export function createWorld(canvas, stages, { calm, finePointer }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 120);
  camera.position.z = 42;
  const sun = light(scene, renderer);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 60 });

  const world = new THREE.Group();
  scene.add(world);

  const N = Math.max(...stages.flatMap((s) => [s.cells.length, s.narrowCells?.length ?? 0]));
  const blocks = new THREE.InstancedMesh(blockGeometry, plastic(), N);
  blocks.castShadow = blocks.receiveShadow = true;
  blocks.frustumCulled = false;
  blocks.setColorAt(0, color.white);
  world.add(blocks);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#24104a', opacity: 0.2 }));
  floor.receiveShadow = true;
  world.add(floor);

  // Per-block personality: when it leaves, which way it arcs, how it tumbles.
  const r = random(3);
  const dir = [], axis = [], delay = [], spin = [];
  for (let i = 0; i < N; i++) {
    dir.push(new THREE.Vector3().randomDirection());
    axis.push(new THREE.Vector3().randomDirection());
    delay.push(r()); spin.push(r() * 6.28);
  }
  const off = new Float32Array(N * 3), vel = new Float32Array(N * 3);

  // --- the cursor: a loose block that tumbles after the pointer
  const buddy = new THREE.Mesh(blockGeometry, plastic());
  buddy.material.color = color.tangerine.clone();
  buddy.visible = false;
  scene.add(buddy);
  const pointer = { x: 0, y: 0, speed: 0, inside: false, busy: false };
  const ray = new THREE.Raycaster(), localRay = new THREE.Ray(), inverse = new THREE.Matrix4();

  const crew = createCrew(plastic), CREW = stages.findIndex((x) => x.crew);
  world.add(crew.group);

  // --- the play plate
  const MAX = 700, SIZE = 10, TALL = 9;
  const placed = new THREE.InstancedMesh(blockGeometry, plastic(), MAX);
  placed.castShadow = placed.receiveShadow = true;
  placed.frustumCulled = false;
  placed.count = 0;
  const ghost = new THREE.Mesh(blockGeometry, plastic());
  ghost.material.transparent = true;
  ghost.visible = false;
  world.add(placed, ghost);
  const play = { blocks: [], orbit: 0, removing: false, color: 'tangerine', target: null, active: false, pop: 0 };
  const box = new THREE.Box3(), hit = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), rq = new THREE.Quaternion();

  const local = ([x, y, z], out) => out.set(x - 4.5, y + 1, z - 4.5);
  const taken = (cell) => play.blocks.some((b) => b[0] === cell[0] && b[1] === cell[1] && b[2] === cell[2]);
  const fits = ([x, y, z]) => x >= 0 && z >= 0 && x < SIZE && z < SIZE && y >= 0 && y < TALL;

  function point() {
    ray.setFromCamera(pointer, camera);
    localRay.copy(ray.ray).applyMatrix4(inverse.copy(world.matrixWorld).invert());
    localRay.direction.normalize();
  }

  // Nearest block under the pointer, and the empty cell touching the face it hits.
  function aim() {
    let best = Infinity, target = null;
    const test = (cell, base) => {
      local(cell, p);
      box.min.copy(p).subScalar(0.5); box.max.copy(p).addScalar(0.5);
      if (!localRay.intersectBox(box, hit)) return;
      const d = hit.distanceTo(localRay.origin);
      if (d >= best) return;
      best = d;
      const n = [hit.x - p.x, hit.y - p.y, hit.z - p.z];
      const k = base ? 1 : n.map(Math.abs).reduce((a, v, i, l) => (v > l[a] ? i : a), 0);
      const next = cell.slice(0, 3); // position only: the new block brings its own colour
      next[k] += Math.sign(n[k]) || 1;
      if (base) next[1] = 0;
      target = { hit: base ? null : cell, next };
    };
    for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) test([x, -1, z], true);
    play.blocks.forEach((b) => test(b, false));
    return target;
  }

  function showPlaced() {
    placed.count = play.blocks.length;
    play.blocks.forEach((b, i) => {
      const last = i === play.blocks.length - 1 ? play.pop : 0;
      local(b, p); p.y += last * 1.6;
      placed.setMatrixAt(i, m.compose(p, q.identity(), s.setScalar(1 + Math.sin(last * 9) * last * 0.25)));
      placed.setColorAt(i, color[b[3]]);
    });
    placed.instanceMatrix.needsUpdate = true;
    if (placed.instanceColor) placed.instanceColor.needsUpdate = true;
  }

  let viewW = 1, viewH = 1, narrow = false;
  const cellsOf = (st) => (narrow && st.narrowCells) || st.cells;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(14));
    viewW = viewH * camera.aspect;
    narrow = camera.aspect < 0.85;
    for (const st of stages) {
      const b = bounds(cellsOf(st)), pose = { ...st.pose, ...(narrow ? st.narrowPose : null) };
      const size = b.map(([a, z]) => z - a);
      st.now = { ...pose, floor: b[1][0], scale: Math.min((viewW * pose.fw) / size[0], (viewH * pose.fh) / size[1], 1.1) };
    }
  }
  resize();

  let intro = calm ? 9 : 0, loose = 0, time = 0;

  function update(stage, dt) {
    time += dt; intro += dt; loose = Math.max(0, loose - dt * 0.9);
    const i = Math.min(Math.floor(stage), stages.length - 1), t = stage - i;
    const A = stages[i], B = stages[Math.min(i + 1, stages.length - 1)];
    const a = A.now, b = B.now, e = ease(t);
    const at = (k) => lerp(a[k], b[k], e);

    const sway = calm ? 0 : 1;
    const playing = clamp(1 - Math.abs(stage - stages.findIndex((x) => x.play)) * 3);
    world.position.set(at('ox') * viewW, at('oy') * viewH, 0);
    world.rotation.set(at('rx') - pointer.y * 0.06 * sway, at('ry') + pointer.x * 0.16 * sway * (1 - playing) + play.orbit * playing + Math.sin(time * 0.5) * 0.05 * sway * (1 - playing), 0);
    world.scale.setScalar(at('scale'));
    world.updateMatrixWorld();
    floor.position.y = at('floor');

    point();

    // --- morphing blocks
    pointer.speed *= Math.exp(-dt * 5);
    const o = localRay.origin, d = localRay.direction;
    const pushing = !calm && pointer.inside && !pointer.busy && playing < 0.1;
    const reach = 2.7, force = 60 + Math.min(pointer.speed, 3) * 190;
    const stiff = lerp(70, 5, loose), drag = Math.exp(-dt * lerp(9, 2.2, loose));
    const from = cellsOf(A), to = cellsOf(B);
    for (let k = 0; k < N; k++) {
      const f = from[k], g = to[k], j = k * 3;
      const u = calm ? (t > 0.5 ? 1 : 0) : ease(clamp(t * 1.6 - delay[k] * 0.6));
      const home = f || g;
      if (!home) { blocks.setMatrixAt(k, m.makeScale(0, 0, 0)); continue; }
      const f1 = f || g, g1 = g || f;
      const lift = Math.sin(Math.PI * u) * 7;
      p.set(lerp(f1[0], g1[0], u), lerp(f1[1], g1[1], u), lerp(f1[2], g1[2], u)).addScaledVector(dir[k], lift);
      if (!f) p.addScaledVector(dir[k], (1 - u) * 14);
      if (!g) p.addScaledVector(dir[k], u * 14);
      if (intro < 3) { // blocks rain down and bounce once into the logo
        const n = clamp((intro - 0.15 - delay[k] * 1.1) / 0.95);
        p.y += n < 0.72 ? 26 * (1 - (n / 0.72) ** 2) : Math.sin(((n - 0.72) / 0.28) * Math.PI) * 1.1;
      }
      for (let h = 0; h < 3; h++) vel[j + h] -= off[j + h] * stiff * dt;
      if (pushing) {
        const x = p.x + off[j] - o.x, y = p.y + off[j + 1] - o.y, z = p.z + off[j + 2] - o.z;
        const along = x * d.x + y * d.y + z * d.z;
        const px = x - d.x * along, py = y - d.y * along, pz = z - d.z * along;
        const dist = Math.hypot(px, py, pz);
        if (dist < reach) {
          const w = ((1 - dist / reach) ** 2 * force * dt) / (dist + 0.15);
          vel[j] += px * w; vel[j + 1] += py * w; vel[j + 2] += pz * w + (1 - dist / reach) * force * dt * 0.35;
        }
      }
      for (let h = 0; h < 3; h++) { vel[j + h] *= drag; off[j + h] += vel[j + h] * dt; }
      p.x += off[j]; p.y += off[j + 1]; p.z += off[j + 2];
      const messy = lerp(f1[4], g1[4], u) * spin[k];
      q.setFromAxisAngle(axis[k], u * Math.PI * 2 + messy + Math.hypot(off[j], off[j + 1], off[j + 2]) * 0.45);
      blocks.setMatrixAt(k, m.compose(p, q, s.setScalar(lerp(f ? 1 : 0, g ? 1 : 0, u) * lerp(A.hide ? 0 : 1, B.hide ? 0 : 1, u))));
      blocks.setColorAt(k, c.copy(color[f1[3]]).lerp(color[g1[3]], u));
    }
    blocks.instanceMatrix.needsUpdate = blocks.instanceColor.needsUpdate = true;

    crew.update(clamp(1 - Math.abs(stage - CREW)), pointer, camera, time, dt, calm);

    // --- play plate
    placed.visible = playing > 0;
    if (placed.visible) {
      if (play.pop > 0) { play.pop = calm ? 0 : Math.max(0, play.pop - dt * 5); showPlaced(); }
      placed.scale.setScalar(ease(playing) || 0.001);
      if (play.active) play.target = aim();
    }
    const cell = play.target && (play.removing ? play.target.hit : play.target.next);
    ghost.visible = playing > 0.9 && !!cell && (play.removing || (fits(cell) && !taken(cell)));
    if (ghost.visible) {
      local(cell, p); ghost.position.lerp(p, 1 - Math.exp(-dt * 26));
      ghost.scale.setScalar(play.removing ? 1.1 : 0.98 + Math.sin(time * 6) * 0.02 * sway);
      ghost.material.color.copy(color[play.removing ? 'ink' : play.color]);
      ghost.material.opacity = play.removing ? 0.6 : 0.72;
    }

    // --- cursor block
    buddy.visible = finePointer && !calm && pointer.inside && !ghost.visible;
    if (buddy.visible) {
      p.set((pointer.x * viewW) / 2, (pointer.y * viewH) / 2, 0).multiplyScalar(0.8).setZ(camera.position.z * 0.2);
      p.x += 0.75; p.y -= 0.75;
      p.sub(buddy.position).multiplyScalar(1 - Math.exp(-dt * 9));
      buddy.position.add(p);
      const travel = p.length();
      if (travel > 1e-4) {
        axis[0].set(-p.y, p.x, 0).normalize();
        buddy.quaternion.premultiply(rq.setFromAxisAngle(axis[0], travel * 1.3));
      }
      buddy.quaternion.premultiply(rq.setFromAxisAngle(s.set(0.3, 1, 0).normalize(), dt * 0.6));
      const size = pointer.busy ? 0.3 : 0.62;
      buddy.scale.setScalar(lerp(buddy.scale.x, size, 1 - Math.exp(-dt * 12)));
      buddy.material.color.lerp(color[(t > 0.5 ? B : A).buddy], 1 - Math.exp(-dt * 6));
    }
    renderer.render(scene, camera);
  }

  return {
    update, resize, pointer, play, hop: crew.hop,
    aimNow() { point(); play.target = aim(); }, showPlaced, fits, taken,
    maxBlocks: MAX,
    burst(power = 26) {
      if (calm) return;
      loose = 1;
      for (let k = 0; k < N; k++) {
        const w = power * (0.4 + delay[k]);
        vel[k * 3] += dir[k].x * w; vel[k * 3 + 1] += dir[k].y * w + 6; vel[k * 3 + 2] += dir[k].z * w;
      }
    },
  };
}

// The product page: one set you can turn, pull apart and build a layer at a time.
export function createViewer(canvas, { calm }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 200), group = new THREE.Group();
  const sun = light(scene, renderer);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#24104a', opacity: 0.18 }));
  floor.receiveShadow = true;
  scene.add(group); group.add(floor);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let mesh, set, step, shown, size, running = 0, last = 0;
  const view = { step: 0, apart: false, yaw: -0.5, pitch: 0.3 };
  let apart = 0, yaw = -0.5, pitch = 0.3;

  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    const k = calm ? 1 : 1 - Math.exp(-dt * 9);
    apart += ((view.apart ? 1 : 0) - apart) * k; yaw += (view.yaw - yaw) * k; pitch += (view.pitch - pitch) * k;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w && h) {
      if (camera.aspect !== w / h || canvas.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      const far = Math.max(size[1], Math.hypot(size[0], size[2]) / Math.min(1, camera.aspect)) * 2.75 * (1 + apart * 0.62);
      camera.position.set(0, Math.sin(pitch) * far, Math.cos(pitch) * far); camera.lookAt(0, 0, 0);
      group.rotation.y = yaw;
      set.cells.forEach(([x, y, z], i) => {
        const on = step[i] < view.step ? 1 : 0;
        shown[i] = calm ? on : clamp(shown[i] + Math.sign(on - shown[i]) * dt * (2.6 + (i % 7) * 0.3));
        const e = shown[i];
        p.set(x, y, z).multiplyScalar(1 + apart * 0.95); p.y += (1 - e) ** 2 * 7 + apart * size[1] * 0.2;
        mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(Math.min(1, e * 3))));
      });
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    }
    running = requestAnimationFrame(frame);
  }
  const stop = () => { cancelAnimationFrame(running); running = 0; };
  return {
    view, stop,
    show(next) {
      stop();
      if (mesh) { group.remove(mesh); mesh.material.dispose(); mesh.dispose(); }
      set = next; ({ step } = stepsOf(set.cells)); shown = new Float32Array(step.length).fill(1);
      mesh = new THREE.InstancedMesh(blockGeometry, plastic(), step.length);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      set.cells.forEach((c, i) => mesh.setColorAt(i, color[c[3]]));
      group.add(mesh);
      const b = bounds(set.cells);
      size = b.map(([a, z]) => z - a); floor.position.y = b[1][0];
      Object.assign(view, { apart: false, yaw: -0.5, pitch: 0.3 }); apart = 0; yaw = calm ? -0.5 : -2.4;
      last = performance.now(); running = requestAnimationFrame(frame);
    },
  };
}
