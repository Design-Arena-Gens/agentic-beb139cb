"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

type Props = { playing: boolean };

export default function MiniValleyScene({ playing }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef<number | null>(null);
  const apiRef = useRef<{
    stop: () => void;
    start: () => void;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xaad0ff, 0.005);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.1,
      200
    );

    // Lighting - warm morning
    const hemi = new THREE.HemisphereLight(0xfff6d5, 0x446644, 0.6);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.1);
    sun.position.set(-20, 25, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Ground with painted winding dirt path
    const texSize = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = texSize;
    const ctx = canvas.getContext("2d")!;
    // base grass
    const grd = ctx.createLinearGradient(0, 0, 0, texSize);
    grd.addColorStop(0, "#8ed081");
    grd.addColorStop(1, "#7ecb6f");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, texSize, texSize);
    // add subtle speckles
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * texSize, Math.random() * texSize, 1, 1);
    }
    // winding dirt path using bezier
    const path = new Path2D();
    const pts = [
      [0.1, 0.7],
      [0.3, 0.65],
      [0.55, 0.55],
      [0.85, 0.45],
    ];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#b37c4e";
    ctx.lineWidth = texSize * 0.12;
    ctx.filter = "blur(0.5px)";
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * texSize, pts[0][1] * texSize);
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      ctx.quadraticCurveTo(
        (pts[i - 1][0] + x) * 0.5 * texSize,
        (pts[i - 1][1] + y) * 0.5 * texSize,
        x * texSize,
        y * texSize
      );
    }
    ctx.stroke();
    // dirt texture overlays
    ctx.filter = "none";
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = `rgba(80, 40, 20, ${0.05 + Math.random() * 0.1})`;
      const r = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.arc(Math.random() * texSize, Math.random() * texSize, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const groundTexture = new THREE.CanvasTexture(canvas);
    groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.anisotropy = 8;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80, 64, 64),
      new THREE.MeshStandardMaterial({
        map: groundTexture,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Stones
    const stoneGeo = new THREE.DodecahedronGeometry(0.5, 0);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x9da3a6,
      roughness: 1,
      metalness: 0,
    });
    for (let i = 0; i < 30; i++) {
      const s = new THREE.Mesh(stoneGeo, stoneMat);
      const xr = (Math.random() - 0.5) * 70;
      const zr = (Math.random() - 0.5) * 70;
      s.position.set(xr, 0.25, zr);
      s.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      const scale = 0.8 + Math.random() * 0.7;
      s.scale.setScalar(scale);
      s.castShadow = true;
      s.receiveShadow = true;
      scene.add(s);
    }

    // Simple trees at edges
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 2.2, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 1 });
    const crownGeo = new THREE.ConeGeometry(1.2, 2.2, 12);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x2a8f3a, roughness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.castShadow = true;
      trunk.position.y = 1.1;
      group.add(trunk);
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 2.6;
      crown.castShadow = true;
      group.add(crown);
      const xr = (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 6);
      const zr = (Math.random() - 0.5) * 65;
      group.position.set(xr, 0, zr);
      scene.add(group);
    }

    // Path curve for motion (corresponds roughly to painted path)
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-30, 0, 20),
        new THREE.Vector3(-12, 0, 16),
        new THREE.Vector3(0, 0, 10),
        new THREE.Vector3(15, 0, 2),
        new THREE.Vector3(30, 0, -6),
      ],
      false,
      "centripetal",
      0.6
    );

    // JAX - red miniature jeep
    const jax = new THREE.Group();
    // body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.4, 2),
      new THREE.MeshStandardMaterial({ color: 0xd73a3a, roughness: 0.6 })
    );
    body.castShadow = true;
    body.position.y = 1.2;
    jax.add(body);
    // cabin
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xc22f2f, roughness: 0.7 })
    );
    cabin.position.set(0.1, 1.7, 0);
    cabin.castShadow = true;
    jax.add(cabin);
    // bumper with a bit of mud
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.3, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x5c3b24, roughness: 1 })
    );
    bumper.position.set(0, 0.7, 1.2);
    bumper.castShadow = true;
    jax.add(bumper);
    // wheels
    const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.5, 18);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1 });
    function mkWheel(x: number, z: number) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.6, z);
      w.castShadow = true;
      return w;
    }
    const wfl = mkWheel(1.1, 0.9);
    const wfr = mkWheel(-1.1, 0.9);
    const wrl = mkWheel(1.1, -0.9);
    const wrr = mkWheel(-1.1, -0.9);
    jax.add(wfl, wfr, wrl, wrr);
    // headlights with eyes
    function eyeTexture() {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const x = c.getContext("2d")!;
      x.fillStyle = "#fff";
      x.beginPath();
      x.arc(64, 64, 54, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#111";
      x.beginPath();
      x.arc(74, 64, 18, 0, Math.PI * 2);
      x.fill();
      return new THREE.CanvasTexture(c);
    }
    const eyeMat = new THREE.SpriteMaterial({ map: eyeTexture(), depthTest: false });
    const eyeL = new THREE.Sprite(eyeMat);
    eyeL.scale.set(0.7, 0.7, 0.7);
    eyeL.position.set(1.2, 1.3, 1.01);
    const eyeR = new THREE.Sprite(eyeMat.clone());
    eyeR.scale.set(0.7, 0.7, 0.7);
    eyeR.position.set(-1.2, 1.3, 1.01);
    jax.add(eyeL, eyeR);
    jax.position.copy(curve.getPointAt(0.05));
    scene.add(jax);

    // NINO - tiny blue robot with short antenna and tool bag
    const nino = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.5, 0.7, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x2f8bd1, roughness: 0.5 })
    );
    torso.position.y = 1.1;
    torso.castShadow = true;
    nino.add(torso);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0x69b8ff, roughness: 0.6 })
    );
    head.position.y = 1.9;
    head.castShadow = true;
    nino.add(head);
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x9cd3ff, roughness: 0.6 })
    );
    antenna.position.set(0, 2.25, 0);
    nino.add(antenna);
    const handR = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x2f8bd1 })
    );
    handR.position.set(0.35, 0.9, 0.15);
    nino.add(handR);
    const bagPivot = new THREE.Group();
    bagPivot.position.copy(handR.position);
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.45, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x704214, roughness: 1 })
    );
    bag.position.set(0, -0.35, 0);
    bag.castShadow = true;
    bagPivot.add(bag);
    nino.add(bagPivot);
    nino.position.copy(curve.getPointAt(0));
    scene.add(nino);

    // dust particles from JAX
    const dustGeo = new THREE.BufferGeometry();
    const dustCount = 200;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3 + 0] = 0;
      dustPositions[i * 3 + 1] = -5;
      dustPositions[i * 3 + 2] = 0;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xc8b09a,
      size: 0.15,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Postprocessing (bokeh/DoF)
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bokehPass = new BokehPass(scene, camera, {
      focus: 6.0,
      aperture: 0.00028, // small for subtle DoF
      maxblur: 0.01,
    });
    composer.addPass(bokehPass);

    // Resize
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);
    onResize();

    // Camera helper to track JAX left side
    function positionCameraAlong(t: number) {
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(Math.max(0, Math.min(1, t + 0.001)));
      const left = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
      const camPos = p.clone().add(left.multiplyScalar(2.3)).add(new THREE.Vector3(0, 1.0, 0));
      camera.position.copy(camPos);
      // Focus near front-left wheel
      const lookTarget = p.clone().add(tangent.clone().multiplyScalar(1.0)).add(new THREE.Vector3(0, 0.4, 0.7));
      camera.lookAt(lookTarget);
    }

    // Wheel rotation helper
    const wheels: THREE.Mesh[] = [];
    jax.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CylinderGeometry) {
        wheels.push(o);
      }
    });

    let raf = 0;
    const start = () => {
      startedRef.current = performance.now();
      loop();
    };
    const stop = () => {
      cancelAnimationFrame(raf);
    };
    apiRef.current = { start, stop };

    function loop() {
      raf = requestAnimationFrame(loop);
      if (startedRef.current == null) return;
      const tSec = (performance.now() - startedRef.current) / 1000;
      const tNorm = Math.min(1, tSec / 8.0);

      // JAX moves faster ahead
      const jaxT = 0.05 + tNorm * 0.9;
      const ninoT = Math.max(0, jaxT - 0.18);
      const jaxPos = curve.getPointAt(Math.min(1, jaxT));
      const ninoPos = curve.getPointAt(Math.min(1, ninoT));
      jax.position.copy(jaxPos);
      nino.position.copy(ninoPos);

      // Orientations
      const jaxTan = curve.getTangentAt(Math.min(1, jaxT));
      const ninoTan = curve.getTangentAt(Math.min(1, ninoT));
      jax.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), jaxTan.clone().normalize());
      nino.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ninoTan.clone().normalize());
      jax.position.y = 0.7; // ride height
      nino.position.y = 0.0;

      // Wheels spin
      const speed = 12;
      wheels.forEach((w) => (w.rotation.x -= speed * 0.03));

      // Bag swings as NINO struggles
      bagPivot.rotation.z = Math.sin(tSec * 6.5) * 0.6;
      bagPivot.rotation.x = Math.sin(tSec * 2.5) * 0.15;

      // Dust puffs behind JAX
      const dp = dust.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const base = i * 3;
        // respawn logic
        if (dp.getY(i) < -0.1) {
          const backward = jaxTan.clone().multiplyScalar(-0.8);
          const side = new THREE.Vector3().crossVectors(jaxTan, new THREE.Vector3(0, 1, 0)).normalize();
          const jitter = side.multiplyScalar((Math.random() - 0.5) * 0.6);
          const spawn = jaxPos.clone().add(backward).add(new THREE.Vector3(0, 0.4, 0)).add(jitter);
          dp.setXYZ(i, spawn.x, spawn.y, spawn.z);
        } else {
          dp.setXYZ(i, dp.getX(i), dp.getY(i) - 0.015, dp.getZ(i));
        }
      }
      dp.needsUpdate = true;
      dustMat.opacity = THREE.MathUtils.lerp(dustMat.opacity, 0.7, 0.05);

      // Camera low tracking shot from left
      positionCameraAlong(Math.min(1, jaxT));

      composer.render();
    }

    start();

    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      composer.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => {
    if (!apiRef.current) return;
    if (playing) apiRef.current.start();
    else apiRef.current.stop();
  }, [playing]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}

