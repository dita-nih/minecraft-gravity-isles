// Rendering: Three.js scene, instanced voxel chunks, sky, clouds, crystal orbs and the hover outline.
import * as THREE from 'three';
import { BLOCKS, WATER, CRYSTAL } from './constants.js';
import { makeBlockTextures } from './textures.js';
import { mulberry32 } from './noise.js';

export class Renderer {
  constructor(canvas, { low = false } = {}) {
    this.low = low;
    this.gpu = new THREE.WebGLRenderer({
      canvas,
      antialias: !low,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.gpu.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.gpu.setSize(window.innerWidth, window.innerHeight);
    this.gpu.shadowMap.enabled = !low;
    this.gpu.shadowMap.type = THREE.PCFSoftShadowMap;
    this.gpu.outputColorSpace = THREE.SRGBColorSpace;
    this.gpu.toneMapping = THREE.ACESFilmicToneMapping;
    this.gpu.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8ec7ee);
    this.scene.fog = new THREE.Fog(0x9ec8ee, 58, 175);

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 420);
    this.camera.rotation.order = 'YXZ';

    this.hemi = new THREE.HemisphereLight(0xc4e7ff, 0x4d6a3c, 1.15);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1cf, 2.5);
    this.sun.position.set(62, 92, 38);
    this.sun.castShadow = !low;
    this.sun.shadow.mapSize.set(low ? 512 : 2048, low ? 512 : 2048);
    const shadow = this.sun.shadow.camera;
    shadow.left = -52;
    shadow.right = 52;
    shadow.top = 62;
    shadow.bottom = -52;
    shadow.near = 1;
    shadow.far = 280;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.025;
    this.sun.target.position.set(32, 22, 32);
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.materials = this.buildMaterials();
    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.blockGroup = new THREE.Group();
    this.scene.add(this.blockGroup);

    this.orbGroup = new THREE.Group();
    this.scene.add(this.orbGroup);
    this.orbCoreGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.orbShellGeo = new THREE.OctahedronGeometry(0.72, 0);
    this.orbCoreMat = new THREE.MeshStandardMaterial({
      color: 0x47e8ff,
      emissive: 0x18c8ff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.25,
    });
    this.orbShellMat = new THREE.MeshBasicMaterial({
      color: 0x6ef4ff,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.cloudGroup = new THREE.Group();
    this.scene.add(this.cloudGroup);
    this.buildClouds();

    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008)),
      new THREE.LineBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95 }),
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    window.addEventListener('resize', () => this.resize());
  }

  buildMaterials() {
    const textures = makeBlockTextures();
    const materials = new Map();

    for (let id = 1; id < BLOCKS.length; id++) {
      const block = BLOCKS[id];
      const set = textures.get(id);
      const finish = (map) => {
        const material = new THREE.MeshStandardMaterial({
          map,
          roughness: id === WATER ? 0.18 : id === CRYSTAL ? 0.32 : 0.94,
          metalness: id === CRYSTAL ? 0.15 : 0,
          transparent: !!block.transparent,
          opacity: block.transparent ? 0.72 : 1,
          depthWrite: !block.transparent,
        });
        if (block.emissive) {
          material.emissive = new THREE.Color(block.emissive);
          material.emissiveIntensity = 0.85;
        }
        return material;
      };

      if (set.top && set.side) {
        const side = finish(set.side);
        // BoxGeometry face order: +x, -x, +y, -y, +z, -z. The -y face is the
        // grass top too, so the inverted island is green when seen from below.
        materials.set(id, [side, side, finish(set.top), finish(set.top), side, side]);
      } else {
        materials.set(id, finish(set.main));
      }
    }
    return materials;
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.gpu.setSize(window.innerWidth, window.innerHeight);
  }

  buildClouds() {
    const rnd = mulberry32(0x1f3a5c7d);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      fog: true,
    });
    const puff = new THREE.IcosahedronGeometry(1, 1);

    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + rnd() * 0.5;
      const radius = 38 + rnd() * 26;
      const cloud = new THREE.Group();
      const parts = 3 + ((rnd() * 2) | 0);
      for (let p = 0; p < parts; p++) {
        const chunk = new THREE.Mesh(puff, material);
        chunk.position.set((rnd() - 0.5) * 9, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 4);
        chunk.scale.set(3.5 + rnd() * 4, 1.1 + rnd() * 1.1, 2.2 + rnd() * 2.6);
        cloud.add(chunk);
      }
      cloud.position.set(32 + Math.cos(angle) * radius, 43 + rnd() * 8, 32 + Math.sin(angle) * radius);
      cloud.userData.drift = 0.45 + rnd() * 0.6;
      this.cloudGroup.add(cloud);
    }
  }

  /** Rebuild the instanced meshes: one per block type, with hidden faces dropped. */
  rebuild(world) {
    for (const child of this.blockGroup.children) child.dispose?.();
    this.blockGroup.clear();

    const visible = new Map();
    world.forEach((x, y, z, type) => {
      if (type === WATER) {
        if (
          this.wetOrSolid(world, x + 1, y, z) && this.wetOrSolid(world, x - 1, y, z) &&
          this.wetOrSolid(world, x, y + 1, z) && this.wetOrSolid(world, x, y - 1, z) &&
          this.wetOrSolid(world, x, y, z + 1) && this.wetOrSolid(world, x, y, z - 1)
        ) return;
      } else if (
        world.opaqueAt(x + 1, y, z) && world.opaqueAt(x - 1, y, z) &&
        world.opaqueAt(x, y + 1, z) && world.opaqueAt(x, y - 1, z) &&
        world.opaqueAt(x, y, z + 1) && world.opaqueAt(x, y, z - 1)
      ) {
        return;
      }
      let bucket = visible.get(type);
      if (!bucket) {
        bucket = [];
        visible.set(type, bucket);
      }
      bucket.push(x, y, z);
    });

    const dummy = new THREE.Object3D();
    for (const [type, cells] of visible) {
      const material = this.materials.get(type);
      const count = cells.length / 3;
      if (!material || count === 0) continue;

      const mesh = new THREE.InstancedMesh(this.box, material, count);
      for (let i = 0; i < count; i++) {
        dummy.position.set(cells[i * 3] + 0.5, cells[i * 3 + 1] + 0.5, cells[i * 3 + 2] + 0.5);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = type !== WATER;
      mesh.receiveShadow = type !== WATER;
      this.blockGroup.add(mesh);
    }
  }

  wetOrSolid(world, x, y, z) {
    const type = world.get(x, y, z);
    return type !== 0;
  }

  addOrbs(world) {
    this.orbGroup.clear();
    for (const orb of world.orbs) {
      if (orb.taken) continue;
      const core = new THREE.Mesh(this.orbCoreGeo, this.orbCoreMat);
      const shell = new THREE.Mesh(this.orbShellGeo, this.orbShellMat);
      core.position.set(orb.x, orb.y, orb.z);
      shell.position.copy(core.position);
      core.castShadow = false;
      shell.raycast = () => {};
      this.orbGroup.add(core, shell);
      orb.mesh = core;
      orb.shell = shell;
    }
  }

  hideOrb(orb) {
    if (orb.mesh) orb.mesh.visible = false;
    if (orb.shell) orb.shell.visible = false;
  }

  updateOrbs(seconds) {
    const children = this.orbGroup.children;
    for (let i = 0; i < children.length; i += 2) {
      const core = children[i];
      const shell = children[i + 1];
      if (!core || !core.visible) continue;
      core.rotation.y = seconds * 1.6;
      core.rotation.x = Math.sin(seconds * 0.8) * 0.25;
      if (shell) shell.scale.setScalar(1 + Math.sin(seconds * 3 + i) * 0.08);
    }
  }

  updateClouds(dt) {
    for (const cloud of this.cloudGroup.children) {
      cloud.position.x += dt * cloud.userData.drift;
      if (cloud.position.x > 92) cloud.position.x = -28;
    }
  }

  /** Slow day cycle: the sun wheels around the isles and the sky warms and cools. */
  setSky(milliseconds) {
    const angle = milliseconds * 0.00022 + 1.1;
    this.sun.position.set(
      32 + Math.cos(angle) * 92,
      26 + Math.sin(angle) * 82,
      32 + Math.cos(angle * 0.6) * 64,
    );
    const daylight = Math.max(0.16, Math.sin(angle) * 0.5 + 0.62);
    this.sun.intensity = 1.35 + daylight * 1.7;
    this.hemi.intensity = 0.62 + daylight * 0.72;

    const sky = new THREE.Color().setHSL(0.575, 0.58, 0.42 + daylight * 0.28);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
  }

  setHighlight(hit) {
    if (!hit) {
      this.highlight.visible = false;
      return;
    }
    this.highlight.visible = true;
    this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  render() {
    this.gpu.render(this.scene, this.camera);
  }
}
