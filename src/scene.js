import * as THREE from 'three';
import { gsap, onProgress, STOPS } from './progress.js';
import { height, buildPath } from './terrain.js';
import { buildProps, buildSky } from './props.js';

export function start({ reducedMotion }) {
  const isPhone = window.matchMedia('(max-width: 760px)').matches;

  const PALETTE = {
    fog: new THREE.Color('#2E2A6B'),
    bands: ['#0F5E6B', '#16858A', '#2BB3A3', '#F2C14E', '#F28B66', '#E85D75'].map((c) => new THREE.Color(c)),
    ball: new THREE.Color('#FFD25E'),
    ballStripe: new THREE.Color('#FFF6E5'),
  };

  // ---------- renderer ----------
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isPhone, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('No WebGL context');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isPhone ? 1.5 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(PALETTE.fog, 150, 360);
  const camera = new THREE.PerspectiveCamera(isPhone ? 55 : 42, window.innerWidth / window.innerHeight, 0.5, 900);

  // flat toon lighting for props (terrain and ball use their own flat shaders)
  scene.add(new THREE.AmbientLight('#ffffff', 1.5));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(-0.5, 0.8, 0.35);
  scene.add(sun);

  const sky = buildSky({ isPhone });
  scene.add(sky.group);

  // ---------- terrain ----------
  {
    const W = 220, zMin = -290, zMax = 50;
    const geo = new THREE.PlaneGeometry(W, zMax - zMin, isPhone ? 80 : 150, isPhone ? 130 : 240);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, (zMax + zMin) / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      fog: true,
      uniforms: {
        ...THREE.UniformsLib.fog,
        bands: { value: PALETTE.bands },
        cuts: { value: [0.5, 5.0, 10.0, 16.0, 25.5] },
        lightDir: { value: new THREE.Vector3(-0.5, 0.8, 0.35).normalize() },
      },
      vertexShader: `
        #include <fog_pars_vertex>
        varying float vH; varying vec3 vN;
        void main(){
          vH = position.y; vN = normal;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform vec3 bands[6]; uniform float cuts[5]; uniform vec3 lightDir;
        varying float vH; varying vec3 vN;
        void main(){
          vec3 c = bands[5];
          if (vH < cuts[4]) c = bands[4];
          if (vH < cuts[3]) c = bands[3];
          if (vH < cuts[2]) c = bands[2];
          if (vH < cuts[1]) c = bands[1];
          if (vH < cuts[0]) c = bands[0];
          float d = dot(normalize(vN), lightDir);
          c *= d > 0.55 ? 1.0 : 0.84;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    scene.add(new THREE.Mesh(geo, mat));
  }

  const props = buildProps({ isPhone });
  scene.add(props.group);

  // ---------- path ----------
  const path = buildPath(isPhone ? 700 : 1200);
  const BALL_R = 1.3;
  const pathPoint = (s, out = new THREE.Vector3()) => {
    const i = Math.min(path.samples - 1, Math.max(0, Math.floor(s)));
    const f = Math.min(1, Math.max(0, s - i));
    const a = path.pts[i], b = path.pts[i + 1];
    return out.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f + BALL_R, a.z + (b.z - a.z) * f);
  };
  const splitP = (p) => {
    const i = Math.min(STOPS - 1, Math.max(0, Math.floor(p)));
    return { i, t: Math.min(1, Math.max(0, p - i)) };
  };
  const sampleAt = (p) => {
    const { i, t } = splitP(p);
    const a = path.stationSample[i], b = path.stationSample[i + 1];
    return a + (b - a) * t;
  };

  // ---------- ball ----------
  const ballGroup = new THREE.Group();
  const ballSpin = new THREE.Group();
  ballGroup.add(ballSpin);
  scene.add(ballGroup);
  ballSpin.add(new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: { base: { value: PALETTE.ball }, stripe: { value: PALETTE.ballStripe } },
      vertexShader: `varying vec3 vL; varying vec3 vN; void main(){ vL = position; vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 base; uniform vec3 stripe; varying vec3 vL; varying vec3 vN;
        void main(){
          vec3 c = abs(vL.y) < 0.32 ? stripe : base;
          float rim = 1.0 - max(dot(vN, vec3(0.0,0.0,1.0)), 0.0);
          c = mix(c, vec3(1.0, 0.62, 0.45), step(0.72, rim) * 0.35);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  ));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sky.glow, color: '#ffd889', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85,
  }));
  halo.scale.setScalar(BALL_R * 7);
  scene.add(halo);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(BALL_R * 1.1, 24),
    new THREE.MeshBasicMaterial({ color: '#0B0A26', transparent: true, opacity: 0.35, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  // ---------- camera spline ----------
  const camPts = [], lookPts = [];
  for (let k = 0, steps = 60; k <= steps; k++) {
    const s = (k / steps) * path.samples;
    const p = pathPoint(s, new THREE.Vector3());
    const a = pathPoint(Math.max(0, s - path.samples * 0.08)).clone();
    const b = pathPoint(Math.min(path.samples, s + path.samples * 0.08));
    const dir = b.sub(a).setY(0).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const c = p.clone().addScaledVector(dir, isPhone ? -44 : -48).addScaledVector(side, isPhone ? 0 : -8);
    c.y = Math.max(p.y + (isPhone ? 30 : 24), height(c.x, c.z) + 7);
    // keep a clear line of sight: lift the camera until no hill sits between it and the ball
    for (let it = 0; it < 40; it++) {
      let blocked = false;
      for (let k2 = 1; k2 < 12; k2++) {
        const q = c.clone().lerp(p, k2 / 12);
        if (height(q.x, q.z) + 2.4 > q.y) { blocked = true; break; }
      }
      if (!blocked) break;
      c.y += 1.5;
    }
    camPts.push(c);
    // phone: look below the ball so it sits in the top half, above the text panel
    lookPts.push(p.clone()
      .addScaledVector(dir, isPhone ? 4 : 16)
      .addScaledVector(side, isPhone ? 0 : -12)
      .add(new THREE.Vector3(0, isPhone ? -9 : 7, 0)));
  }
  const camCurve = new THREE.CatmullRomCurve3(camPts, false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(lookPts, false, 'centripetal');

  // ---------- state ----------
  const state = { target: 0, progress: 0, lastP: 0, pointer: new THREE.Vector2(), pointerS: new THREE.Vector2() };
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), prevBall = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const bounce = { y: 0 };

  function land() {
    gsap.killTweensOf(ballGroup.scale);
    gsap.killTweensOf(bounce);
    gsap.timeline()
      .to(ballGroup.scale, { x: 1.18, y: 0.78, z: 1.18, duration: 0.09, ease: 'power2.out' })
      .to(ballGroup.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: 'elastic.out(1, 0.35)' });
    gsap.timeline()
      .to(bounce, { y: 0.9, duration: 0.18, ease: 'power2.out', delay: 0.06 })
      .to(bounce, { y: 0, duration: 0.45, ease: 'bounce.out' });
  }

  function place(p, dt, immediate = false) {
    const ballPos = pathPoint(sampleAt(p)).clone();
    const delta = ballPos.clone().sub(prevBall);
    const dist = delta.length();
    if (!immediate && dist > 1e-5 && dist < 20) {
      tmpQ.setFromAxisAngle(new THREE.Vector3().crossVectors(UP, delta).normalize(), dist / BALL_R);
      ballSpin.quaternion.premultiply(tmpQ);
    }
    prevBall.copy(ballPos);
    ballGroup.position.copy(ballPos);
    ballGroup.position.y += bounce.y;
    halo.position.copy(ballGroup.position);
    shadow.position.set(ballPos.x, height(ballPos.x, ballPos.z) + 0.06, ballPos.z);
    shadow.material.opacity = 0.35 / (1 + bounce.y * 0.8);

    // landed in a valley: p crossed close to a whole number while moving
    if (!immediate) {
      const near = Math.round(p);
      if (Math.abs(p - near) < 0.004 && Math.abs(state.lastP - near) >= 0.004 && Math.abs(p - state.lastP) > 1e-5) land();
    }
    state.lastP = p;

    const u = Math.min(1, Math.max(0, sampleAt(p) / path.samples));
    const wantPos = camCurve.getPointAt(u);
    const wantLook = lookCurve.getPointAt(u);
    wantPos.x += state.pointerS.x * 2.2;
    wantPos.y += -state.pointerS.y * 1.2;
    if (immediate) { camPos.copy(wantPos); camLook.copy(wantLook); }
    else {
      const k = 1 - Math.exp(-dt * 4.0);
      camPos.lerp(wantPos, k);
      camLook.lerp(wantLook, k);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  const resize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', () => { resize(); if (reducedMotion) renderer.render(scene, camera); });

  if (reducedMotion) {
    // static scene: one frame from the peak, page scrolls normally over it
    place(0, 0, true);
    props.update(0);
    renderer.render(scene, camera);
    return;
  }

  onProgress((p) => { state.target = p; });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    state.pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  }, { passive: true });

  state.progress = state.lastP = state.target;
  place(state.progress, 0, true);

  const clock = new THREE.Clock();
  let elapsed = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    state.progress += (state.target - state.progress) * (1 - Math.exp(-dt * 5.0));
    if (Math.abs(state.target - state.progress) < 1e-4) state.progress = state.target;
    state.pointerS.lerp(state.pointer, 1 - Math.exp(-dt * 3.0));
    place(state.progress, dt);
    props.update(elapsed);
    sky.update(elapsed);
    renderer.render(scene, camera);
  }
  const run = () => { clock.getDelta(); renderer.setAnimationLoop(frame); };
  const stop = () => renderer.setAnimationLoop(null);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
  run();
}
