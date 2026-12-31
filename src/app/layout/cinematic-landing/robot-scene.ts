import * as THREE from 'three';

/** A small articulated scene, loaded only when the career journey reaches it. */
export function mountRobot(canvas: HTMLCanvasElement, reducedMotion: boolean): () => void {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 50);
  camera.position.set(0, .25, 7.1);
  camera.lookAt(0, .15, 0);
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xe4f1f5, metalness: .42, roughness: .22, clearcoat: 1 });
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x08243a, metalness: .42, roughness: .18, clearcoat: 1 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x64ffdf, emissive: 0x15bdad, emissiveIntensity: 1.8, roughness: .25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x65d9e0, transparent: true, opacity: .35, metalness: .2, roughness: .12, clearcoat: 1 });
  const sphere = new THREE.SphereGeometry(1, 36, 24);
  const materials = [pearl, dark, glow, glass];
  const studio = document.createElement('canvas');
  studio.width = 512; studio.height = 256;
  const context = studio.getContext('2d');
  let environment: THREE.WebGLRenderTarget | undefined;
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#d5ecff'); gradient.addColorStop(.38, '#426c82');
    gradient.addColorStop(.58, '#102a3a'); gradient.addColorStop(1, '#1c5861');
    context.fillStyle = gradient; context.fillRect(0, 0, 512, 256);
    context.fillStyle = '#ffffff'; context.fillRect(52, 32, 58, 82);
    context.fillStyle = '#90fff0'; context.fillRect(315, 48, 22, 96);
    context.fillStyle = '#c7e8ff'; context.fillRect(415, 30, 64, 30);
    const texture = new THREE.CanvasTexture(studio);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    environment = pmrem.fromEquirectangular(texture);
    scene.environment = environment.texture;
    texture.dispose(); pmrem.dispose();
  }
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x3e7587, metalness: .75, roughness: .22, clearcoat: 1 });
  materials.push(trim);
  const trimGeometry = new THREE.TorusGeometry(1, .035, 12, 80);
  function rimRing(parent: THREE.Object3D, x: number, y: number, z: number, a: number, b: number, material: THREE.Material) {
    const ring = new THREE.Mesh(trimGeometry, material);
    ring.position.set(x,y,z); ring.scale.set(a,b,Math.min(a,b)); parent.add(ring); return ring;
  }
  function ball(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, a: number, b: number, c: number) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.position.set(x, y, z); mesh.scale.set(a, b, c); parent.add(mesh); return mesh;
  }
  const robot = new THREE.Group(); scene.add(robot);
  ball(robot, pearl, 0, -.55, 0, .72, .83, .52);
  ball(robot, dark, 0, .12, 0, .27, .26, .26);
  ball(robot, glow, 0, -.39, .49, .16, .16, .055);
  rimRing(robot, 0, -.39, .51, .2, .2, trim);
  ball(robot, pearl, 0, -.91, .27, .46, .27, .23);
  rimRing(robot, 0, -.93, .42, .31, .12, trim);
  const head = new THREE.Group(); head.position.y = .74; robot.add(head);
  ball(head, pearl, 0, 0, 0, .86, .64, .57);
  ball(head, dark, 0, -.015, .39, .69, .43, .26);
  rimRing(head, 0, -.015, .48, .68, .42, trim);
  ball(head, pearl, -.82, -.02, 0, .14, .24, .23);
  ball(head, pearl, .82, -.02, 0, .14, .24, .23);
  ball(head, glow, -.91, -.02, .05, .035, .12, .12);
  ball(head, glow, .91, -.02, .05, .035, .12, .12);
  const eyes = new THREE.Group(); eyes.position.set(0, .035, .63); head.add(eyes);
  ball(eyes, glow, -.27, 0, 0, .13, .12, .055);
  ball(eyes, glow, .27, 0, 0, .13, .12, .055);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(.115, .026, 10, 32, Math.PI * .75), glow);
  smile.rotation.z = Math.PI * 1.13; smile.position.set(0, -.16, .64); head.add(smile);
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .62, -.26, 0); robot.add(arm); arms.push(arm);
    ball(arm, dark, 0, 0, 0, .19, .19, .19);
    ball(arm, pearl, side * .23, -.18, 0, .28, .19, .2);
    ball(arm, dark, side * .43, -.31, 0, .14, .14, .14);
    ball(arm, pearl, side * .58, -.46, 0, .17, .28, .17);
    const hand = new THREE.Group(); hand.position.set(side * .68, -.68, 0); arm.add(hand);
    ball(hand, pearl, 0, 0, 0, .18, .17, .12);
    for (let i = 0; i < 4; i++) {
      const finger = ball(hand, pearl, (i - 1.5) * .075, -.16 - Math.sin(i * Math.PI / 3) * .035, 0, .044, .13, .055);
      finger.rotation.z = (i - 1.5) * .09;
    }
    ball(hand, pearl, -side * .16, -.035, 0, .06, .12, .06).rotation.z = side * .5;
  }
  const orbit = new THREE.Group(); scene.add(orbit);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, .012, 8, 120), glow);
  ring.rotation.x = .3; ring.rotation.z = -.22; orbit.add(ring);
  const bubbles: THREE.Mesh[] = [];
  for (const [x,y,z,r] of [[-1.55,.8,.1,.18],[1.52,.6,0,.23],[-1.25,-1.15,.15,.12]]) {
    bubbles.push(ball(orbit, glass, x,y,z,r,r,r));
  }
  scene.add(new THREE.HemisphereLight(0xc4f5ff, 0x173a57, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 3.1); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x46ffe1, 2.8); rim.position.set(-3, 1, -2); scene.add(rim);
  let visible = true, frame = 0, pointerX = 0, pointerY = 0;
  const resize = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  const pointer = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width - .5) * 2;
    pointerY = ((event.clientY - rect.top) / rect.height - .5) * 2;
  };
  const reset = () => { pointerX = 0; pointerY = 0; };
  const draw = (time: number) => {
    if (!visible || document.hidden) return;
    const t = time / 1000;
    robot.position.y = Math.sin(t * 1.8) * .065;
    head.rotation.y += (pointerX * .24 - head.rotation.y) * .07;
    head.rotation.x += (pointerY * .12 - head.rotation.x) * .07;
    eyes.scale.y = Math.sin(t * 2.1) > .997 ? .1 : 1;
    arms[1].rotation.z = 2.25 + Math.sin(t * 3) * .2;
    orbit.rotation.z = Math.sin(t * .7) * .06;
    bubbles.forEach((b, i) => { b.rotation.y = t * .15 + i; });
    renderer.render(scene, camera); frame = requestAnimationFrame(draw);
  };
  const resume = () => {
    cancelAnimationFrame(frame);
    if (!document.hidden && visible && !reducedMotion) frame = requestAnimationFrame(draw);
    else if (visible && !document.hidden) { arms[1].rotation.z = 2.25; renderer.render(scene, camera); }
  };
  const intersection = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; resume(); });
  const size = new ResizeObserver(resize);
  intersection.observe(canvas); size.observe(canvas); resize(); resume();
  canvas.addEventListener('pointermove', pointer); canvas.addEventListener('pointerleave', reset);
  document.addEventListener('visibilitychange', resume);
  return () => {
    visible = false; cancelAnimationFrame(frame); intersection.disconnect(); size.disconnect();
    canvas.removeEventListener('pointermove', pointer); canvas.removeEventListener('pointerleave', reset);
    document.removeEventListener('visibilitychange', resume);
    sphere.dispose(); smile.geometry.dispose(); ring.geometry.dispose(); trimGeometry.dispose();
    environment?.dispose(); materials.forEach(m => m.dispose()); renderer.dispose();
  };
}
