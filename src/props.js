// Small original props per valley + sky (gradient, stars, planets, clouds).
// Everything is chunky primitives with flat two-tone toon shading.
import * as THREE from 'three';
import { STATIONS, height } from './terrain.js';

const C = {
  cream: '#FFF6E5', coral: '#FF7A59', yellow: '#FFD25E', pink: '#FF9EC7',
  teal: '#2BB3A3', deepTeal: '#0F5E6B', indigo: '#2E2A6B', ink: '#1B1740', lilac: '#8E86D6',
};

const gradientMap = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const mats = new Map();
const toon = (color) => {
  if (!mats.has(color)) mats.set(color, new THREE.MeshToonMaterial({ color, gradientMap }));
  return mats.get(color);
};
const mesh = (geo, color, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, toon(color));
  m.position.set(x, y, z);
  return m;
};
const onGround = (obj, x, z, lift = 0) => {
  obj.position.set(x, height(x, z) + lift, z);
  return obj;
};

export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.28)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- sky
export function buildSky({ isPhone }) {
  const group = new THREE.Group();
  const glow = glowTexture();

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#141033') }, horizon: { value: new THREE.Color('#3A3480') } },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; varying vec3 vP;
        void main(){ float t = smoothstep(-0.05, 0.6, vP.y); gl_FragColor = vec4(mix(horizon, top, t), 1.0);
        #include <colorspace_fragment>
        }`,
    })
  );
  dome.renderOrder = -2;
  group.add(dome);

  // stars
  const count = isPhone ? 220 : 420;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(1 - Math.random() * 0.85);   // upper part of the dome
    pos.set([Math.sin(ph) * Math.cos(th) * 520, Math.cos(ph) * 520 + 20, Math.sin(ph) * Math.sin(th) * 520], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    map: glow, color: C.cream, size: isPhone ? 7 : 9, sizeAttenuation: false,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  group.add(stars);

  // planets (flat discs-in-3D with a soft glow; one with a ring)
  const planet = (r, color, shade, x, y, z, ring) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshBasicMaterial({ color, fog: false })));
    const crescent = new THREE.Mesh(new THREE.SphereGeometry(r * 1.002, 32, 16, Math.PI * 0.15, Math.PI * 0.7),
      new THREE.MeshBasicMaterial({ color: shade, fog: false }));
    g.add(crescent);
    if (ring) {
      const rg = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, r * 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: ring, fog: false }));
      rg.rotation.set(Math.PI / 2.4, 0.3, 0);
      rg.scale.z = 0.3;
      g.add(rg);
    }
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.45 }));
    h.scale.setScalar(r * 5);
    g.add(h);
    g.position.set(x, y, z);
    return g;
  };
  const p1 = planet(26, '#FF9EC7', '#E26FA6', -170, 170, -470, '#FFD25E');
  const p2 = planet(12, '#2BB3A3', '#16858A', 200, 130, -380, null);
  const p3 = planet(7, '#FF7A59', '#D9573C', 60, 210, -520, null);
  group.add(p1, p2, p3);

  // floating clouds: rounded puffs, pale, drifting slowly
  const clouds = [];
  const puff = (s) => {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: '#B9B0F0', fog: true, transparent: true, opacity: 0.9 });
    [[0, 0, 0, 1], [1.1, -0.15, 0.2, 0.75], [-1.1, -0.2, -0.1, 0.7], [0.4, 0.35, -0.3, 0.7]].forEach(([x, y, z, r]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r * s, 16, 10), m);
      b.position.set(x * s, y * s, z * s);
      b.scale.y = 0.75;
      g.add(b);
    });
    return g;
  };
  const cloudSpots = [[-58, 50, -50], [60, 46, -95], [-62, 42, -140], [56, 38, -185], [-60, 34, -240], [44, 42, -290], [-90, 56, -320]];
  cloudSpots.forEach(([x, y, z], i) => {
    const c = puff(3 + (i % 3));
    c.position.set(x, y, z);
    c.userData = { x, phase: i * 1.7 };
    clouds.push(c);
    group.add(c);
  });

  return {
    group, glow,
    update(t) {
      stars.rotation.y = t * 0.004;
      stars.material.opacity = 0.85 + Math.sin(t * 1.3) * 0.1;
      clouds.forEach((c) => { c.position.x = c.userData.x + Math.sin(t * 0.08 + c.userData.phase) * 6; });
      p1.rotation.y = t * 0.05;
    },
  };
}

// ---------------------------------------------------------------- props
export function buildProps() {
  const group = new THREE.Group();
  const anim = [];
  const [peak, edu, exp, proj, skills, contact] = STATIONS;

  // Peak: a little flag on the summit
  {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 8), C.cream, 0, 2.5, 0));
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(2.4, -0.7); shape.lineTo(0, -1.4); shape.closePath();
    const flag = mesh(new THREE.ShapeGeometry(shape), C.coral, 0.1, 4.9, 0);
    flag.material.side = THREE.DoubleSide;
    g.add(flag);
    onGround(g, peak.x + 3.2, peak.z - 0.5, -0.2);
    group.add(g);
    anim.push((t) => { flag.scale.x = 1 + Math.sin(t * 3) * 0.08; });
  }

  // Education: a small campus — hall, two towers with pointy roofs, round trees
  {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(6, 2.6, 3.4), C.cream, 0, 1.3, 0));
    g.add(mesh(new THREE.ConeGeometry(3.8, 1.6, 4), C.coral, 0, 3.4, 0));
    g.children[1].rotation.y = Math.PI / 4;
    g.children[1].scale.set(1.15, 1, 0.65);
    for (const sx of [-3.6, 3.6]) {
      g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 4.6, 12), C.cream, sx, 2.3, 0));
      g.add(mesh(new THREE.ConeGeometry(1.15, 2, 12), C.pink, sx, 5.6, 0));
    }
    g.add(mesh(new THREE.BoxGeometry(1.1, 1.6, 0.2), C.indigo, 0, 0.8, 1.72));
    for (const [tx, tz] of [[-6, 2.5], [6.2, 1.8], [5, -2.6]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.2, 6), C.deepTeal, tx, 0.6, tz));
      g.add(mesh(new THREE.SphereGeometry(1.1, 12, 10), C.teal, tx, 1.9, tz));
    }
    onGround(g, edu.x + 10, edu.z - 6, -0.3);
    g.rotation.y = -0.5;
    group.add(g);
  }

  // Experience: a friendly little robot waving
  {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(2.2, 2.4, 1.6), C.coral, 0, 2.2, 0));
    g.add(mesh(new THREE.BoxGeometry(1.2, 0.5, 0.1), C.yellow, 0, 2.4, 0.82));
    const head = new THREE.Group();
    head.position.set(0, 4.2, 0);
    head.add(mesh(new THREE.BoxGeometry(1.9, 1.4, 1.5), C.cream));
    head.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), C.ink, -0.45, 0.1, 0.76));
    head.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), C.ink, 0.45, 0.1, 0.76));
    head.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), C.cream, 0, 1.1, 0));
    head.add(mesh(new THREE.SphereGeometry(0.25, 10, 8), C.yellow, 0, 1.55, 0));
    g.add(head);
    for (const lx of [-0.6, 0.6]) g.add(mesh(new THREE.BoxGeometry(0.55, 1.1, 0.6), C.indigo, lx, 0.55, 0));
    const armL = mesh(new THREE.BoxGeometry(0.45, 1.6, 0.45), C.cream, 0, -0.7, 0);
    const shoulderL = new THREE.Group(); shoulderL.position.set(-1.4, 3.1, 0); shoulderL.add(armL);
    const armR = mesh(new THREE.BoxGeometry(0.45, 1.6, 0.45), C.cream, 0, -0.7, 0);
    const shoulderR = new THREE.Group(); shoulderR.position.set(1.4, 3.1, 0); shoulderR.add(armR);
    g.add(shoulderL, shoulderR);
    onGround(g, exp.x + 8, exp.z - 4, -0.2);
    g.rotation.y = -0.4;
    group.add(g);
    anim.push((t) => {
      shoulderR.rotation.z = 2.4 + Math.sin(t * 4) * 0.35;
      head.rotation.y = Math.sin(t * 0.8) * 0.25;
      g.position.y = height(exp.x + 8, exp.z - 4) - 0.2 + Math.abs(Math.sin(t * 2)) * 0.15;
    });
  }

  // Projects: a satellite overhead and a drifting "point cloud" of cubes
  {
    const sat = new THREE.Group();
    sat.add(mesh(new THREE.BoxGeometry(1.8, 1.8, 2.4), C.cream));
    for (const sx of [-1, 1]) {
      sat.add(mesh(new THREE.BoxGeometry(0.2, 0.2, 1.2), C.cream, sx * 1.3, 0, 0));
      sat.add(mesh(new THREE.BoxGeometry(2.6, 0.12, 1.6), C.deepTeal, sx * 2.9, 0, 0));
    }
    const dish = mesh(new THREE.ConeGeometry(0.9, 0.6, 16, 1, true), C.pink, 0, 1.25, 0);
    dish.rotation.x = Math.PI;
    dish.material.side = THREE.DoubleSide;
    sat.add(dish);
    const base = new THREE.Vector3(proj.x + 8, height(proj.x, proj.z) + 13, proj.z - 8);
    sat.position.copy(base);
    group.add(sat);
    anim.push((t) => {
      sat.rotation.y = t * 0.3;
      sat.rotation.z = Math.sin(t * 0.6) * 0.2;
      sat.position.y = base.y + Math.sin(t * 0.9) * 0.8;
    });

    const cubes = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 4 + (i % 4) * 1.1;
      const c = mesh(geo, i % 3 ? C.yellow : C.pink, Math.cos(a) * r, 2 + (i % 5) * 0.7, Math.sin(a) * r);
      c.rotation.set(a, a * 2, 0);
      cubes.add(c);
    }
    onGround(cubes, proj.x + 7, proj.z - 2);
    group.add(cubes);
    anim.push((t) => { cubes.rotation.y = t * 0.15; });
  }

  // Skills: floating blocks, bobbing out of phase
  {
    const g = new THREE.Group();
    const blocks = [];
    const spec = [[0, 0, 0, C.coral], [2.2, 0.6, -0.5, C.yellow], [-2.1, 0.4, 0.4, C.teal], [1, 2.4, 0.2, C.pink], [-0.9, 2.6, -0.4, C.cream]];
    spec.forEach(([x, y, z, col], i) => {
      const b = mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), col, x, y + 2.2, z);
      b.rotation.set(0.3 * i, 0.5 * i, 0.1);
      b.userData.y = y + 2.2;
      blocks.push(b);
      g.add(b);
    });
    onGround(g, skills.x + 8, skills.z - 4);
    group.add(g);
    anim.push((t) => blocks.forEach((b, i) => {
      b.position.y = b.userData.y + Math.sin(t * 1.2 + i * 1.3) * 0.45;
      b.rotation.y += 0.004;
    }));
  }

  // Contact: a beacon with a pulsing ring at the global minimum
  {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.9, 1.3, 4.5, 10), C.cream, 0, 2.25, 0));
    for (const y of [1.2, 3.0]) g.add(mesh(new THREE.CylinderGeometry(1.02 - y * 0.05, 1.12 - y * 0.05, 0.5, 10), C.coral, 0, y, 0));
    g.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 10), C.indigo, 0, 4.65, 0));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: C.yellow }));
    lamp.position.y = 5.4;
    g.add(lamp);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 40),
      new THREE.MeshBasicMaterial({ color: C.pink, transparent: true, depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 5.4;
    g.add(ring);
    onGround(g, contact.x + 7, contact.z - 5, -0.2);
    group.add(g);
    anim.push((t) => {
      const k = (t * 0.6) % 1;
      ring.scale.setScalar(1 + k * 5);
      ring.material.opacity = 1 - k;
    });
  }

  return { group, update: (t) => anim.forEach((fn) => fn(t)) };
}
