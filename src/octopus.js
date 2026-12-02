import * as THREE from 'three';

// Pre-allocated scratch math objects (Zero allocations in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e1 = new THREE.Euler();
const _m1 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3(0, 0, 1);

/**
 * Builds a thick curved spherical-sector shell geometry for one of the 8 Mantle Petals.
 */
function createThickPetalGeometry(phiSpan, thetaStart = 0.22, thetaEnd = 2.15, rOuter = 1.62, rInner = 1.47) {
  const uSteps = 14;
  const vSteps = 22;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  // Helper to evaluate ovoid-spherical point (slightly taller cephalopod mantle dome)
  function evalPt(u, v, r) {
    const phi = (u - 0.5) * phiSpan;
    const theta = thetaStart + v * (thetaEnd - thetaStart);
    // Slight cephalopod ovoid taper
    const yStretch = 1.12;
    const profileMod = 1.0 + 0.06 * Math.sin(v * Math.PI);
    const rad = r * profileMod;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const x = rad * sinT * Math.sin(phi);
    const y = rad * cosT * yStretch;
    const z = rad * sinT * Math.cos(phi);
    return [x, y, z, sinT * Math.sin(phi), cosT / yStretch, sinT * Math.cos(phi)];
  }

  // 0: Outer surface
  const outerOffset = 0;
  for (let iv = 0; iv <= vSteps; iv++) {
    const v = iv / vSteps;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const [x, y, z, nx, ny, nz] = evalPt(u, v, rOuter);
      positions.push(x, y, z);
      const len = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / len, ny / len, nz / len);
      uvs.push(u, 1 - v);
    }
  }
  const stride = uSteps + 1;
  for (let iv = 0; iv < vSteps; iv++) {
    for (let iu = 0; iu < uSteps; iu++) {
      const a = outerOffset + iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // 1: Inner surface
  const innerOffset = positions.length / 3;
  for (let iv = 0; iv <= vSteps; iv++) {
    const v = iv / vSteps;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const [x, y, z, nx, ny, nz] = evalPt(u, v, rInner);
      positions.push(x, y, z);
      const len = Math.hypot(nx, ny, nz) || 1;
      normals.push(-nx / len, -ny / len, -nz / len);
      uvs.push(u, 1 - v);
    }
  }
  for (let iv = 0; iv < vSteps; iv++) {
    for (let iu = 0; iu < uSteps; iu++) {
      const a = innerOffset + iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Side walls (left edge u=0, right edge u=1)
  function addSideRibbon(uVal, flip) {
    const base = positions.length / 3;
    for (let iv = 0; iv <= vSteps; iv++) {
      const v = iv / vSteps;
      const pOut = evalPt(uVal, v, rOuter);
      const pIn = evalPt(uVal, v, rInner);
      const phi = (uVal - 0.5) * phiSpan;
      const nx = Math.cos(phi) * (flip ? 1 : -1);
      const nz = -Math.sin(phi) * (flip ? 1 : -1);
      positions.push(pOut[0], pOut[1], pOut[2]);
      normals.push(nx, 0, nz);
      uvs.push(0, v);
      positions.push(pIn[0], pIn[1], pIn[2]);
      normals.push(nx, 0, nz);
      uvs.push(0.08, v);
    }
    for (let iv = 0; iv < vSteps; iv++) {
      const a = base + iv * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (flip) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  addSideRibbon(0, false);
  addSideRibbon(1, true);

  // Top & Bottom rim caps (v=0 and v=1)
  function addCapRibbon(vVal, isBottom) {
    const base = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const pOut = evalPt(u, vVal, rOuter);
      const pIn = evalPt(u, vVal, rInner);
      const ny = isBottom ? -1 : 1;
      positions.push(pOut[0], pOut[1], pOut[2]);
      normals.push(0, ny, 0);
      uvs.push(u, 0);
      positions.push(pIn[0], pIn[1], pIn[2]);
      normals.push(0, ny, 0);
      uvs.push(u, 0.08);
    }
    for (let iu = 0; iu < uSteps; iu++) {
      const a = base + iu * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (isBottom) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  addCapRibbon(0, false);
  addCapRibbon(1, true);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

/**
 * Builds the 600-part OCTO-SYNTH MK.IX Biomechanical Octopus Rig.
 */
export class OctopusRig {
  constructor(textures) {
    this.textures = textures;
    this.root = new THREE.Group();
    this.root.name = 'OCTO_SYNTH_MK9';

    // Subsystem lookup map for interactive highlighting & isolation
    this.subsystemMeshes = {
      mantle: [],
      reactor: [],
      optics: [],
      hub: [],
      armLinks: [],
      suction: [],
    };

    // Anchors for 3D-to-2D projected callout leader lines
    this.anchors = {};

    // Current interpolated state parameters
    this.state = {
      mantleOpen: 0,      // 0..1: 8 ceramic petals hinge open + reactor core lifts
      opticsExtend: 0,    // 0..1: telescopic multi-stage optics barrels extend
      armR2Explode: 0,    // 0..1: Hero Arm R2 axial + radial part disassembly
      fullTeardown: 0,    // 0..1: All 600 sub-parts explode in 3D space
      jettingFactor: 0,   // 0..1: Streamlined diagonal jet-propulsion posture
      departingFactor: 0, // 0..1: Horizontal cruise traverse posture
      waveSpeed: 1.0,     // Tentacle travelling-wave speed multiplier
      highlightSub: null, // Currently highlighted subsystem key
      xrayMode: false,    // Diagnostic wireframe/translucent mode
    };

    this._initMaterials();
    this._buildMantleAndCore();
    this._buildStereoOptics();
    this._buildArmHubAndTentacles();
    this._buildVortexWakeRings();
  }

  _initMaterials() {
    const t = this.textures;

    this.materials = {
      ceramicShell: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f4f2ec'),
        map: t.petal.map,
        bumpMap: t.petal.bumpMap,
        bumpScale: 0.018,
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.28,
        clearcoatRoughness: 0.25,
      }),
      ceramicArmLink: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f3f1eb'),
        map: t.armLink.map,
        bumpMap: t.armLink.bumpMap,
        bumpScale: 0.015,
        roughness: 0.36,
        metalness: 0.04,
        clearcoat: 0.25,
        clearcoatRoughness: 0.28,
      }),
      ceramicPlain: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f2EFE9'),
        roughness: 0.35,
        metalness: 0.05,
        clearcoat: 0.25,
      }),
      darkTitanium: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#202328'),
        roughness: 0.38,
        metalness: 0.84,
      }),
      carbonMatte: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#14161a'),
        roughness: 0.65,
        metalness: 0.35,
      }),
      machinedSteel: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#b8bec7'),
        roughness: 0.24,
        metalness: 0.92,
      }),
      anodizedCopper: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#d94e1f'),
        roughness: 0.32,
        metalness: 0.72,
        clearcoat: 0.2,
      }),
      crimsonSuction: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#982c2c'),
        bumpMap: t.suction.bumpMap,
        bumpScale: 0.012,
        roughness: 0.42,
        metalness: 0.45,
        clearcoat: 0.22,
      }),
      braidedHose: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1a1c20'),
        bumpMap: t.reactor.bumpMap,
        bumpScale: 0.035,
        roughness: 0.48,
        metalness: 0.55,
      }),
      sapphireLens: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0c131c'),
        roughness: 0.06,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
      }),
      reactorGlow: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ff6a2b'),
        emissive: new THREE.Color('#ff551a'),
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }),
      wakeRingMat: new THREE.MeshBasicMaterial({
        color: new THREE.Color('#d94e1f'),
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      }),
      ghostMat: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#8e949e'),
        transparent: true,
        opacity: 0.14,
        roughness: 0.45,
        metalness: 0.1,
        depthWrite: false,
      }),
    };
  }

  _reg(sub, mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.userData.subsystem = sub;
    mesh.userData.origMaterial = mesh.material;
    if (this.subsystemMeshes[sub]) {
      this.subsystemMeshes[sub].push(mesh);
    }
    return mesh;
  }

  _buildMantleAndCore() {
    this.mantleGroup = new THREE.Group();
    this.mantleGroup.position.set(0, 1.35, 0);
    this.root.add(this.mantleGroup);

    // 1. 8 Hinged Ceramic Mantle Petals
    this.petals = [];
    const numPetals = 8;
    const petalPhiSpan = (Math.PI * 2) / numPetals - 0.042;
    const petalGeom = createThickPetalGeometry(petalPhiSpan, 0.23, 2.08, 1.64, 1.48);

    // Inner structural rib & orange latch module geometries shared across 8 petals
    const ribGeom = new THREE.BoxGeometry(0.16, 1.45, 0.14);
    const latchGeom = new THREE.BoxGeometry(0.38, 0.24, 0.18);
    const pistonRodGeom = new THREE.CylinderGeometry(0.035, 0.035, 0.75, 10);

    for (let i = 0; i < numPetals; i++) {
      const azimuth = (i / numPetals) * Math.PI * 2 + Math.PI / numPetals;
      const petalCarrier = new THREE.Group();
      petalCarrier.rotation.y = azimuth;
      this.mantleGroup.add(petalCarrier);

      // Pivot point at lower equatorial hinge of the petal (r ~ 1.38, y ~ -0.78)
      const hingePivot = new THREE.Group();
      hingePivot.position.set(0, -0.78, 1.38);
      petalCarrier.add(hingePivot);

      // Offset mesh inside hingePivot so its origin matches mantleGroup center
      const shellContainer = new THREE.Group();
      shellContainer.position.set(0, 0.78, -1.38);
      hingePivot.add(shellContainer);

      const petalMesh = this._reg('mantle', new THREE.Mesh(petalGeom, this.materials.ceramicShell));
      shellContainer.add(petalMesh);

      // Inner dark titanium spine rib inside each petal
      const ribMesh = this._reg('mantle', new THREE.Mesh(ribGeom, this.materials.darkTitanium));
      ribMesh.position.set(0, 0.42, 1.36);
      ribMesh.rotation.x = 0.35;
      shellContainer.add(ribMesh);

      // Internal orange locking block visible through top slits
      const latchMesh = this._reg('mantle', new THREE.Mesh(latchGeom, this.materials.anodizedCopper));
      latchMesh.position.set(0, 1.05, 1.12);
      latchMesh.rotation.x = 0.62;
      shellContainer.add(latchMesh);

      // Hinge actuator strut
      const strutMesh = this._reg('mantle', new THREE.Mesh(pistonRodGeom, this.materials.machinedSteel));
      strutMesh.position.set(0, -0.15, 1.22);
      strutMesh.rotation.x = -0.45;
      shellContainer.add(strutMesh);

      this.petals.push({
        index: i,
        azimuth,
        carrier: petalCarrier,
        hingePivot,
        shellContainer,
        petalMesh,
      });
    }

    // Anchor on Petal #1 for callout leader
    this.anchors.shellPetal = new THREE.Object3D();
    this.anchors.shellPetal.position.set(0, 0.35, 1.62);
    this.petals[1].shellContainer.add(this.anchors.shellPetal);

    // 2. Dorsal Apex Cap (Top Lock Crown)
    this.apexCapGroup = new THREE.Group();
    this.apexCapGroup.position.set(0, 1.78, 0);
    this.mantleGroup.add(this.apexCapGroup);

    const capDisk = this._reg(
      'mantle',
      new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.16, 24), this.materials.darkTitanium)
    );
    this.apexCapGroup.add(capDisk);

    const capRing = this._reg(
      'mantle',
      new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.032, 12, 32), this.materials.anodizedCopper)
    );
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = 0.04;
    this.apexCapGroup.add(capRing);

    // 3. Internal Braided Hydraulic & Neural Reactor Core (rises when mantle opens)
    this.reactorGroup = new THREE.Group();
    this.reactorGroup.position.set(0, 0.35, 0);
    this.mantleGroup.add(this.reactorGroup);

    // Central dark titanium reactor chassis sphere
    const coreChassis = this._reg(
      'reactor',
      new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 20), this.materials.carbonMatte)
    );
    this.reactorGroup.add(coreChassis);

    // Inner pulsing orange bio-reactor core
    this.reactorPulseMesh = this._reg(
      'reactor',
      new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 2), this.materials.reactorGlow)
    );
    this.reactorGroup.add(this.reactorPulseMesh);

    // 14 Intertwined Braided Hydraulic Hoses & Neural Conduits (matching the dense knot in frame 00:06)
    this.reactorHoses = [];
    for (let h = 0; h < 14; h++) {
      const pts = [];
      const segs = 64;
      const seedA = h * 1.37;
      const seedB = h * 2.19;
      const freq1 = 2 + (h % 3);
      const freq2 = 3 + ((h + 1) % 4);
      const rBase = 0.72 + (h % 4) * 0.085;

      for (let s = 0; s <= segs; s++) {
        const t = (s / segs) * Math.PI * 2;
        const r = rBase + 0.14 * Math.sin(freq2 * t + seedA);
        const theta = t * freq1 + 0.45 * Math.cos(freq2 * t + seedB);
        const phi = 0.95 * Math.sin(freq2 * t + seedA) + (h / 14 - 0.5) * 1.1;
        const x = r * Math.cos(phi) * Math.cos(theta);
        const y = r * Math.sin(phi) * 1.05 + 0.12;
        const z = r * Math.cos(phi) * Math.sin(theta);
        pts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const tubeRadius = h % 3 === 0 ? 0.068 : 0.052;
      const tubeGeom = new THREE.TubeGeometry(curve, 72, tubeRadius, 10, true);
      const mat = h % 5 === 0 ? this.materials.anodizedCopper : this.materials.braidedHose;
      const hoseMesh = this._reg('reactor', new THREE.Mesh(tubeGeom, mat));
      this.reactorGroup.add(hoseMesh);
      this.reactorHoses.push(hoseMesh);
    }

    // Copper manifold blocks & micro-accumulators embedded in the braided reactor knot
    const blockGeom = new THREE.BoxGeometry(0.24, 0.16, 0.2);
    const cylGeom = new THREE.CylinderGeometry(0.09, 0.09, 0.34, 14);
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2;
      const elev = (k % 3 - 1) * 0.36;
      const isCopper = k % 2 === 0;
      const part = this._reg(
        'reactor',
        new THREE.Mesh(isCopper ? blockGeom : cylGeom, isCopper ? this.materials.anodizedCopper : this.materials.machinedSteel)
      );
      part.position.set(Math.cos(ang) * 0.84, elev + 0.18, Math.sin(ang) * 0.84);
      part.rotation.set(ang * 0.7, ang, 0.4);
      this.reactorGroup.add(part);
    }

    this.anchors.reactorCore = new THREE.Object3D();
    this.anchors.reactorCore.position.set(0.45, 0.55, 0.45);
    this.reactorGroup.add(this.anchors.reactorCore);

    // 4. Lower Hydraulic Pump Core, White Ceramic Drive Guard & Ventral Siphon
    this.pumpCoreGroup = new THREE.Group();
    this.pumpCoreGroup.position.set(0, -0.58, 0);
    this.mantleGroup.add(this.pumpCoreGroup);

    const pumpCyl = this._reg(
      'reactor',
      new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.82, 0.74, 24), this.materials.darkTitanium)
    );
    this.pumpCoreGroup.add(pumpCyl);

    // 8 Radial Pump Pistons around the pump core
    const radialPistonGeom = new THREE.CylinderGeometry(0.14, 0.14, 1.05, 14);
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const rp = this._reg('reactor', new THREE.Mesh(radialPistonGeom, this.materials.machinedSteel));
      rp.position.set(Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62);
      rp.rotation.z = Math.PI / 2;
      rp.rotation.y = -a;
      this.pumpCoreGroup.add(rp);
    }

    // White Ceramic Drive Guard Bowl (lower mantle collar seen in MANTLE OPEN)
    this.driveGuardGroup = new THREE.Group();
    this.driveGuardGroup.position.set(0, -0.52, 0);
    this.mantleGroup.add(this.driveGuardGroup);

    const guardBowlGeom = new THREE.CylinderGeometry(1.48, 1.08, 0.62, 32, 1, true);
    const guardBowl = this._reg('mantle', new THREE.Mesh(guardBowlGeom, this.materials.ceramicPlain));
    this.driveGuardGroup.add(guardBowl);

    const guardRim = this._reg(
      'mantle',
      new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.055, 12, 36), this.materials.darkTitanium)
    );
    guardRim.rotation.x = Math.PI / 2;
    guardRim.position.y = 0.31;
    this.driveGuardGroup.add(guardRim);

    this.anchors.driveGuard = new THREE.Object3D();
    this.anchors.driveGuard.position.set(-1.38, 0.1, 0.35);
    this.driveGuardGroup.add(this.anchors.driveGuard);

    this.anchors.pumpCore = new THREE.Object3D();
    this.anchors.pumpCore.position.set(0.75, 0.15, 0.4);
    this.pumpCoreGroup.add(this.anchors.pumpCore);
  }

  _buildStereoOptics() {
    this.optics = [];
    // Two front-lateral eyes at ±34 degrees azimuth, slightly below mantle equator
    const eyeAzimuths = [-0.58, 0.58];

    for (let i = 0; i < 2; i++) {
      const az = eyeAzimuths[i];
      const eyeRoot = new THREE.Group();
      // Position on lower-front hemisphere of mantle
      const rMount = 1.46;
      const yMount = -0.32;
      eyeRoot.position.set(Math.sin(az) * rMount, yMount, Math.cos(az) * rMount);
      eyeRoot.rotation.y = az;
      eyeRoot.rotation.x = 0.12;
      this.mantleGroup.add(eyeRoot);

      // Stage 1: Ceramic Eye Socket Fairing
      const socketGroup = new THREE.Group();
      eyeRoot.add(socketGroup);

      const fairingMesh = this._reg(
        'optics',
        new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, 0.36, 28), this.materials.ceramicPlain)
      );
      fairingMesh.rotation.x = Math.PI / 2;
      socketGroup.add(fairingMesh);

      const socketInner = this._reg(
        'optics',
        new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.39, 28), this.materials.darkTitanium)
      );
      socketInner.rotation.x = Math.PI / 2;
      socketGroup.add(socketInner);

      // Stage 2: Anodized Copper-Orange Outer Ring + Knurled Bezel
      const outerRingGroup = new THREE.Group();
      eyeRoot.add(outerRingGroup);

      const copperRing = this._reg(
        'optics',
        new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 16, 36), this.materials.anodizedCopper)
      );
      copperRing.position.z = 0.21;
      outerRingGroup.add(copperRing);

      const outerBarrel = this._reg(
        'optics',
        new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.32, 28), this.materials.darkTitanium)
      );
      outerBarrel.rotation.x = Math.PI / 2;
      outerBarrel.position.z = 0.12;
      outerRingGroup.add(outerBarrel);

      // Stage 3: Telescopic Inner Machined Barrel + 4 Guide Rods
      const teleBarrelGroup = new THREE.Group();
      eyeRoot.add(teleBarrelGroup);

      const teleCyl = this._reg(
        'optics',
        new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.39, 0.38, 24), this.materials.carbonMatte)
      );
      teleCyl.rotation.x = Math.PI / 2;
      teleCyl.position.z = 0.18;
      teleBarrelGroup.add(teleCyl);

      const rodGeom = new THREE.CylinderGeometry(0.022, 0.022, 0.48, 8);
      for (let r = 0; r < 4; r++) {
        const ra = (r / 4) * Math.PI * 2 + Math.PI / 4;
        const rod = this._reg('optics', new THREE.Mesh(rodGeom, this.materials.machinedSteel));
        rod.rotation.x = Math.PI / 2;
        rod.position.set(Math.cos(ra) * 0.4, Math.sin(ra) * 0.4, 0.14);
        teleBarrelGroup.add(rod);
      }

      // Stage 4: 8-Blade Mechanical Aperture Iris
      const irisGroup = new THREE.Group();
      irisGroup.position.z = 0.28;
      eyeRoot.add(irisGroup);

      const irisBlades = [];
      const bladeGeom = new THREE.BoxGeometry(0.18, 0.07, 0.025);
      for (let b = 0; b < 8; b++) {
        const ba = (b / 8) * Math.PI * 2;
        const bladePivot = new THREE.Group();
        bladePivot.rotation.z = ba;
        irisGroup.add(bladePivot);

        const blade = this._reg('optics', new THREE.Mesh(bladeGeom, this.materials.machinedSteel));
        blade.position.set(0.16, 0.08, 0);
        blade.rotation.z = 0.35;
        bladePivot.add(blade);
        irisBlades.push(blade);
      }

      // Stage 5: Convex Sapphire Glass Lens & Retina Sensor
      const retinaGroup = new THREE.Group();
      retinaGroup.position.z = 0.24;
      eyeRoot.add(retinaGroup);

      const lensGlass = this._reg(
        'optics',
        new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42),
          this.materials.sapphireLens
        )
      );
      lensGlass.rotation.x = Math.PI / 2;
      retinaGroup.add(lensGlass);

      const sensorRing = this._reg(
        'optics',
        new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 10, 24), this.materials.anodizedCopper)
      );
      sensorRing.position.z = 0.06;
      retinaGroup.add(sensorRing);

      this.optics.push({
        index: i,
        eyeRoot,
        socketGroup,
        outerRingGroup,
        teleBarrelGroup,
        irisGroup,
        irisBlades,
        retinaGroup,
      });
    }

    // Callout anchors on Eye #1 (Right-side eye in front view) for OPTICS OPEN
    const heroEye = this.optics[1];
    this.anchors.eyeSocket = new THREE.Object3D();
    this.anchors.eyeSocket.position.set(0.35, -0.3, 0.05);
    heroEye.socketGroup.add(this.anchors.eyeSocket);

    this.anchors.outerRing = new THREE.Object3D();
    this.anchors.outerRing.position.set(0.42, 0.0, 0.22);
    heroEye.outerRingGroup.add(this.anchors.outerRing);

    this.anchors.retina = new THREE.Object3D();
    this.anchors.retina.position.set(0.24, 0.18, 0.15);
    heroEye.retinaGroup.add(this.anchors.retina);

    this.anchors.iris = new THREE.Object3D();
    this.anchors.iris.position.set(0.18, 0.25, 0.05);
    heroEye.irisGroup.add(this.anchors.iris);

    // Secondary glass port anchor on Eye #0 for MANTLE OPEN
    this.anchors.glassPort = new THREE.Object3D();
    this.anchors.glassPort.position.set(-0.35, 0.0, 0.25);
    this.optics[0].outerRingGroup.add(this.anchors.glassPort);
  }

  _buildArmHubAndTentacles() {
    // Central Lower Arm Hub & Ventral Siphon Base
    this.hubGroup = new THREE.Group();
    this.hubGroup.position.set(0, -0.15, 0);
    this.root.add(this.hubGroup);

    const hubCore = this._reg(
      'hub',
      new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.88, 0.65, 24), this.materials.darkTitanium)
    );
    this.hubGroup.add(hubCore);

    // Ventral Propulsion Siphon Bell beneath the Arm Hub
    this.siphonGroup = new THREE.Group();
    this.siphonGroup.position.set(0, -0.56, 0);
    this.hubGroup.add(this.siphonGroup);

    const siphonBell = this._reg(
      'hub',
      new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.42, 24), this.materials.carbonMatte)
    );
    this.siphonGroup.add(siphonBell);

    const siphonAccent = this._reg(
      'hub',
      new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.042, 12, 28), this.materials.anodizedCopper)
    );
    siphonAccent.rotation.x = Math.PI / 2;
    siphonAccent.position.y = -0.12;
    this.siphonGroup.add(siphonAccent);

    this.anchors.armHub = new THREE.Object3D();
    this.anchors.armHub.position.set(0.95, 0.0, 0.35);
    this.hubGroup.add(this.anchors.armHub);

    // Shared geometries for the 8 x 12 = 96 tentacle segments (scaled per segment taper)
    // Using unit-scale geometries and mesh scaling keeps GPU vertex buffer memory tiny and fast
    const outerShellGeom = new THREE.CylinderGeometry(
      1,
      0.92,
      1,
      20,
      1,
      false,
      -Math.PI * 0.72,
      Math.PI * 1.44
    );
    const innerShellCapGeom = new THREE.CylinderGeometry(0.95, 0.88, 0.96, 16);
    const spineCoreGeom = new THREE.CylinderGeometry(0.38, 0.35, 1.05, 12);
    const pistonGeom = new THREE.CylinderGeometry(0.11, 0.11, 0.95, 8);
    const ballJointGeom = new THREE.SphereGeometry(0.56, 16, 12);
    const jointFlangeGeom = new THREE.CylinderGeometry(0.66, 0.66, 0.16, 16);
    const suctionCupGeom = new THREE.CylinderGeometry(0.32, 0.24, 0.24, 18);
    const suctionCavityGeom = new THREE.CylinderGeometry(0.22, 0.18, 0.26, 14);
    const suctionStalkGeom = new THREE.CylinderGeometry(0.12, 0.15, 0.22, 10);

    // 8 Tentacles arranged radially:
    // Arm 0 = R1 (front-left screen / starboard front)
    // Arm 1 = R2 (HERO ARM for "ARM R2 APART" — extends left on screen!)
    // Arm 2 = R3 (mid-back right)
    // Arm 3 = R4 (rear right)
    // Arm 4 = L4 (rear left)
    // Arm 5 = L3 (mid-back left)
    // Arm 6 = L2 (mid-front left)
    // Arm 7 = L1 (front-right screen / port front)
    const armConfigs = [
      { id: 'R1', az: -0.45, spreadBias: -0.15 },
      { id: 'R2', az: -1.18, spreadBias: -0.05 }, // Hero Arm R2 (extends to viewer's left)
      { id: 'R3', az: -1.96, spreadBias: 0.08 },
      { id: 'R4', az: -2.72, spreadBias: 0.15 },
      { id: 'L4', az: 2.72, spreadBias: -0.15 },
      { id: 'L3', az: 1.96, spreadBias: -0.08 },
      { id: 'L2', az: 1.18, spreadBias: 0.05 },
      { id: 'L1', az: 0.45, spreadBias: 0.15 },
    ];

    this.arms = [];
    const numSegments = 12;

    for (let aIdx = 0; aIdx < 8; aIdx++) {
      const cfg = armConfigs[aIdx];
      const armRoot = new THREE.Group();
      armRoot.name = `ARM_${cfg.id}`;
      this.hubGroup.add(armRoot);

      // Root Actuator Shoulder Gimbal
      const rootActuator = new THREE.Group();
      const mountRadius = 0.98;
      rootActuator.position.set(Math.sin(cfg.az) * mountRadius, -0.05, Math.cos(cfg.az) * mountRadius);
      rootActuator.rotation.y = cfg.az;
      armRoot.add(rootActuator);

      const shoulderBall = this._reg(
        'hub',
        new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), this.materials.darkTitanium)
      );
      rootActuator.add(shoulderBall);

      const shoulderCollar = this._reg(
        'hub',
        new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.48, 0.34, 20), this.materials.ceramicPlain)
      );
      shoulderCollar.rotation.x = Math.PI / 2;
      shoulderCollar.position.z = 0.22;
      rootActuator.add(shoulderCollar);

      const shoulderRing = this._reg(
        'hub',
        new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.032, 10, 24), this.materials.anodizedCopper)
      );
      shoulderRing.position.z = 0.38;
      rootActuator.add(shoulderRing);

      // Build 12 tapered segments per arm
      const segments = [];
      for (let s = 0; s < numSegments; s++) {
        const frac = s / (numSegments - 1);
        // Smooth organic taper from base (0.46) to spiral tip (0.085)
        const radius = THREE.MathUtils.lerp(0.45, 0.085, Math.pow(frac, 0.82));
        const length = THREE.MathUtils.lerp(0.62, 0.24, frac);

        const segGroup = new THREE.Group();
        armRoot.add(segGroup);

        // 1. Outer Ceramic White Armor Link (separates dorsally +Y in local segment space)
        const outerLinkGroup = new THREE.Group();
        segGroup.add(outerLinkGroup);

        const armorShell = this._reg(
          'armLinks',
          new THREE.Mesh(outerShellGeom, this.materials.ceramicArmLink)
        );
        // Orient cylinder along segment forward (+Z) with dorsal arch on +Y
        armorShell.rotation.x = Math.PI / 2;
        armorShell.rotation.y = Math.PI;
        armorShell.scale.set(radius, length * 0.88, radius);
        outerLinkGroup.add(armorShell);

        // Inner dark liner inside the white ceramic C-shell
        const innerLiner = this._reg(
          'armLinks',
          new THREE.Mesh(innerShellCapGeom, this.materials.carbonMatte)
        );
        innerLiner.rotation.x = Math.PI / 2;
        innerLiner.scale.set(radius * 0.92, length * 0.84, radius * 0.92);
        outerLinkGroup.add(innerLiner);

        // 2. Inner Titanium Structural Spine & Twin Hydraulic Pistons (stays on centerline)
        const innerSpineGroup = new THREE.Group();
        segGroup.add(innerSpineGroup);

        const spineMesh = this._reg(
          'armLinks',
          new THREE.Mesh(spineCoreGeom, this.materials.darkTitanium)
        );
        spineMesh.rotation.x = Math.PI / 2;
        spineMesh.scale.set(radius, length, radius);
        innerSpineGroup.add(spineMesh);

        // Twin hydraulic pistons left & right of spine
        for (const side of [-1, 1]) {
          const piston = this._reg(
            'armLinks',
            new THREE.Mesh(pistonGeom, this.materials.machinedSteel)
          );
          piston.rotation.x = Math.PI / 2;
          piston.position.set(side * radius * 0.48, -radius * 0.12, 0);
          piston.scale.set(radius, length * 0.95, radius);
          innerSpineGroup.add(piston);
        }

        // 3. Spherical Ball-Joint Coupler at proximal end of segment
        const ballJointGroup = new THREE.Group();
        segGroup.add(ballJointGroup);

        const ballMesh = this._reg(
          'armLinks',
          new THREE.Mesh(ballJointGeom, this.materials.darkTitanium)
        );
        ballMesh.position.z = -length * 0.48;
        ballMesh.scale.setScalar(radius);
        ballJointGroup.add(ballMesh);

        const flangeMesh = this._reg(
          'armLinks',
          new THREE.Mesh(jointFlangeGeom, this.materials.carbonMatte)
        );
        flangeMesh.rotation.x = Math.PI / 2;
        flangeMesh.position.z = -length * 0.42;
        flangeMesh.scale.setScalar(radius);
        ballJointGroup.add(flangeMesh);

        // 4. Paired Ventral Crimson Suction Wheels (2 pairs on larger segments, 1 pair on distal segments)
        const suctionGroup = new THREE.Group();
        segGroup.add(suctionGroup);

        const numRows = s < 8 ? 2 : 1;
        const cupScale = radius * 1.05;
        for (let row = 0; row < numRows; row++) {
          const zOff = numRows === 2 ? (row === 0 ? -length * 0.22 : length * 0.22) : 0;
          for (const side of [-1, 1]) {
            const cupHolder = new THREE.Group();
            cupHolder.position.set(side * radius * 0.56, -radius * 0.88, zOff);
            // Slight outward splay for paired suction cups
            cupHolder.rotation.z = side * 0.28;
            suctionGroup.add(cupHolder);

            const stalk = this._reg(
              'suction',
              new THREE.Mesh(suctionStalkGeom, this.materials.darkTitanium)
            );
            stalk.position.y = 0.12 * cupScale;
            stalk.scale.setScalar(cupScale);
            cupHolder.add(stalk);

            const cupWheel = this._reg(
              'suction',
              new THREE.Mesh(suctionCupGeom, this.materials.crimsonSuction)
            );
            cupWheel.scale.setScalar(cupScale);
            cupHolder.add(cupWheel);

            const cavity = this._reg(
              'suction',
              new THREE.Mesh(suctionCavityGeom, this.materials.carbonMatte)
            );
            cavity.position.y = -0.02 * cupScale;
            cavity.scale.setScalar(cupScale);
            cupHolder.add(cavity);
          }
        }

        segments.push({
          index: s,
          frac,
          radius,
          length,
          segGroup,
          outerLinkGroup,
          innerSpineGroup,
          ballJointGroup,
          suctionGroup,
        });
      }

      this.arms.push({
        index: aIdx,
        id: cfg.id,
        azimuth: cfg.az,
        spreadBias: cfg.spreadBias,
        armRoot,
        rootActuator,
        segments,
      });
    }

    // Attach 3D Callout Leader Anchors on Hero Arm R2 (arms[1]) and Arm L1 (arms[7])
    const armR2 = this.arms[1];
    this.anchors.rootActuator = new THREE.Object3D();
    this.anchors.rootActuator.position.set(0, 0.25, 0.25);
    this.arms[0].rootActuator.add(this.anchors.rootActuator);

    this.anchors.outerLink = new THREE.Object3D();
    this.anchors.outerLink.position.set(0, 0.38, 0);
    armR2.segments[3].outerLinkGroup.add(this.anchors.outerLink);

    this.anchors.ballJoint = new THREE.Object3D();
    this.anchors.ballJoint.position.set(0, 0, -0.25);
    armR2.segments[4].ballJointGroup.add(this.anchors.ballJoint);

    this.anchors.suctionWheel = new THREE.Object3D();
    this.anchors.suctionWheel.position.set(0, -0.45, 0);
    armR2.segments[5].suctionGroup.add(this.anchors.suctionWheel);

    this.anchors.spiralTip = new THREE.Object3D();
    this.anchors.spiralTip.position.set(0, 0, 0.15);
    armR2.segments[11].segGroup.add(this.anchors.spiralTip);

    // Additional anchors for full TEARDOWN view
    this.anchors.teardownArmLinks = new THREE.Object3D();
    this.anchors.teardownArmLinks.position.set(0, 0.35, 0);
    armR2.segments[4].outerLinkGroup.add(this.anchors.teardownArmLinks);

    this.anchors.teardownSuction = new THREE.Object3D();
    this.anchors.teardownSuction.position.set(0, -0.4, 0);
    this.arms[6].segments[5].suctionGroup.add(this.anchors.teardownSuction);

    this.anchors.teardownOptics = new THREE.Object3D();
    this.anchors.teardownOptics.position.set(0.3, 0.1, 0.25);
    this.optics[0].outerRingGroup.add(this.anchors.teardownOptics);
  }

  _buildVortexWakeRings() {
    // Subtle hydrodynamic pulse rings for JETTING and DEPARTING modes
    this.wakeGroup = new THREE.Group();
    this.root.add(this.wakeGroup);
    this.wakeRings = [];
    for (let i = 0; i < 4; i++) {
      const ringMat = this.materials.wakeRingMat.clone();
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.52, 36), ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.visible = false;
      this.wakeGroup.add(ringMesh);
      this.wakeRings.push({ mesh: ringMesh, mat: ringMat, phaseOffset: i * 0.25 });
    }
  }

  /**
   * Highlights or isolates a specific subsystem (or null to reset).
   * Non-selected subsystems turn into a translucent technical ghost shell.
   */
  setHighlightSubsystem(subKey) {
    this.state.highlightSub = subKey;
    const allSubs = Object.keys(this.subsystemMeshes);
    for (const k of allSubs) {
      const isMatch = !subKey || k === subKey;
      for (const mesh of this.subsystemMeshes[k]) {
        mesh.material = isMatch ? mesh.userData.origMaterial : this.materials.ghostMat;
        mesh.castShadow = isMatch;
      }
    }
  }

  setXrayMode(enabled) {
    this.state.xrayMode = enabled;
    this.materials.ceramicShell.wireframe = enabled;
    this.materials.ceramicArmLink.wireframe = enabled;
    this.materials.ceramicPlain.wireframe = enabled;
  }

  /**
   * Deterministic frame update: computes all 600 part transforms as a pure function of time `t` and `this.state`.
   */
  update(t) {
    const s = this.state;
    const wTime = t * s.waveSpeed;

    const mOpen = THREE.MathUtils.clamp(s.mantleOpen, 0, 1);
    const oExt = THREE.MathUtils.clamp(s.opticsExtend, 0, 1);
    const r2Exp = THREE.MathUtils.clamp(s.armR2Explode, 0, 1);
    const fullExp = THREE.MathUtils.clamp(s.fullTeardown, 0, 1);
    const jet = THREE.MathUtils.clamp(s.jettingFactor, 0, 1);
    const dep = THREE.MathUtils.clamp(s.departingFactor, 0, 1);

    // 1. Whole-Body Posture & Hydrodynamic Locomotion (HOLDING vs JETTING vs DEPARTING)
    // Pulse cycle for jetting propulsion (fast power stroke, smooth recovery)
    const jetCycle = (wTime * 0.85) % 1.0;
    const jetPulse = Math.sin(jetCycle * Math.PI * 2);
    const jetThrust = Math.max(0, Math.sin(jetCycle * Math.PI * 2 - 0.3));

    // Station-keeping gentle vertical respiration
    const hoverBob = Math.sin(wTime * 1.6) * 0.12 * (1 - fullExp * 0.8);

    // Body position
    const jetPosX = -0.55 * jet + Math.cos(jetCycle * Math.PI * 2) * 0.28 * jet;
    const jetPosY = 0.25 * jet - Math.sin(jetCycle * Math.PI * 2) * 0.22 * jet;
    // Departing sweeps smoothly right-ward across the viewport with cyclic loop
    const depSweep = Math.sin(wTime * 0.55) * 1.35 * dep;

    this.root.position.set(
      jetPosX + depSweep,
      hoverBob + jetPosY + 0.15 * fullExp,
      0
    );

    // Body orientation:
    // In JETTING: pitched up-left (-54 deg Z, slight Y turn) matching frame 00:00 / 00:19
    // In DEPARTING: pitched right (+66 deg Z) matching frame 00:16 / 00:18
    const targetRotZ = -0.92 * jet + 1.12 * dep;
    const targetRotX = 0.15 * jet + 0.08 * dep + Math.sin(wTime * 1.1) * 0.03 * (1 - fullExp);
    const targetRotY = -0.25 * jet + 0.28 * dep;

    this.root.rotation.set(targetRotX, targetRotY, targetRotZ);

    // 2. Mantle Assembly & 8 Hinged Ceramic Petals
    const petalBloom = Math.max(mOpen, fullExp * 0.85);
    const mantleBreath = 1.0 + Math.sin(wTime * 1.6) * 0.015 * (1 - petalBloom) - 0.05 * jetThrust * jet;
    this.mantleGroup.position.y = 1.35 + fullExp * 0.55;
    this.mantleGroup.scale.set(mantleBreath, 1 / Math.sqrt(mantleBreath), mantleBreath);

    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      // Staggered petal wave during opening
      const stagger = i * 0.04;
      const localOpen = THREE.MathUtils.clamp((petalBloom - stagger) / (1 - 0.28), 0, 1);
      const easeOpen = localOpen * localOpen * (3 - 2 * localOpen);

      // Hinge outward up to 66 degrees (1.15 rad) in MANTLE OPEN
      p.hingePivot.rotation.x = easeOpen * 1.12;

      // In full TEARDOWN, petals also translate radially outward and upward
      const radialTear = fullExp * 1.35;
      const verticalTear = fullExp * (0.45 + (i % 2) * 0.22);
      p.hingePivot.position.set(0, -0.78 + verticalTear, 1.38 + radialTear);
    }

    // Dorsal Apex Cap lifts above the reactor core when mantle opens or tears down
    this.apexCapGroup.position.y = 1.78 + petalBloom * 1.45 + fullExp * 1.1;
    this.apexCapGroup.rotation.y = wTime * 0.4;

    // 3. Internal Braided Hydraulic Reactor Core & Pump Core
    // Lifts prominently out of the open petal crown in MANTLE OPEN (matching frame 00:06!)
    const coreLift = mOpen * 1.18 + fullExp * 0.82;
    this.reactorGroup.position.y = 0.35 + coreLift;
    this.reactorGroup.rotation.y = Math.sin(wTime * 0.5) * 0.12;

    const pulseScale = 1.0 + Math.sin(wTime * 3.2) * 0.035;
    this.reactorPulseMesh.scale.setScalar(pulseScale);
    this.materials.reactorGlow.emissiveIntensity = 1.2 + Math.sin(wTime * 4.0) * 0.5 + (s.highlightSub === 'reactor' ? 1.5 : 0);

    // Pump Core & Drive Guard separation in TEARDOWN
    this.pumpCoreGroup.position.y = -0.58 - fullExp * 0.35;
    this.driveGuardGroup.position.y = -0.52 - fullExp * 0.65;

    // 4. Dual Stereoscopic Telescopic Optics Pods
    const eyeExt = Math.max(oExt, fullExp * 0.95);
    for (let i = 0; i < 2; i++) {
      const eye = this.optics[i];
      // Multi-stage telescoping barrels along eye local +Z axis
      eye.socketGroup.position.z = fullExp * 0.45;
      eye.outerRingGroup.position.z = eyeExt * 0.52 + fullExp * 0.65;
      eye.teleBarrelGroup.position.z = eyeExt * 0.96 + fullExp * 0.95;
      eye.irisGroup.position.z = 0.28 + eyeExt * 1.22 + fullExp * 1.25;
      eye.retinaGroup.position.z = 0.24 + eyeExt * 1.38 + fullExp * 1.55;

      // Rotate iris group and dilate blades when optics extend
      eye.irisGroup.rotation.z = eyeExt * 0.65 + Math.sin(wTime * 1.5) * 0.08;
      const bladeAngle = 0.35 - eyeExt * 0.48;
      for (const blade of eye.irisBlades) {
        blade.rotation.z = bladeAngle;
      }
    }

    // 5. Arm Hub & Ventral Siphon separation in TEARDOWN
    this.hubGroup.position.y = -0.15 - fullExp * 0.55;
    this.siphonGroup.position.y = -0.56 - fullExp * 0.95;

    // 6. 8 Articulated 12-Segment Tentacles (Forward Kinematics + Axial/Radial Teardown)
    const streamBundle = Math.max(jet, dep);

    for (let aIdx = 0; aIdx < 8; aIdx++) {
      const arm = this.arms[aIdx];
      const isHeroR2 = aIdx === 1;
      // Explosion factor for this arm (either Hero R2 mode or Full Teardown mode)
      const armExplode = isHeroR2 ? Math.max(r2Exp, fullExp) : fullExp;

      // Radial hub separation during teardown
      const rootRadialOffset = 0.98 + fullExp * 0.72 + (isHeroR2 ? r2Exp * 0.22 : 0);
      arm.rootActuator.position.set(
        Math.sin(arm.azimuth) * rootRadialOffset,
        -0.05 - fullExp * 0.2,
        Math.cos(arm.azimuth) * rootRadialOffset
      );

      // Running cursor for forward kinematics chain in armRoot local space
      _v1.copy(arm.rootActuator.position);

      // Base azimuth direction of this tentacle
      let baseAz = arm.azimuth;
      // In JETTING / DEPARTING, arms sweep backward toward the ventral/trailing axis (-Y)
      // In ARM R2 APART, Hero Arm R2 sweeps prominently out to the viewer's left (-X)
      if (isHeroR2 && r2Exp > 0.001) {
        baseAz = THREE.MathUtils.lerp(baseAz, -Math.PI * 0.48, r2Exp);
      }

      _q1.setFromAxisAngle(_up, baseAz);

      for (let sIdx = 0; sIdx < arm.segments.length; sIdx++) {
        const seg = arm.segments[sIdx];
        const frac = seg.frac;

        // 1) Organic Station-Keeping Wave Posture (HOLDING / MANTLE OPEN / OPTICS OPEN)
        const wavePhase = wTime * 2.1 - sIdx * 0.46 + aIdx * 0.78;
        // Arch upward near base, sweep outward in middle, curl into iconic logarithmic spiral at tip
        let holdPitch = -0.18 + frac * 0.42 + Math.sin(wavePhase) * 0.11 * (1 - frac * 0.3);
        if (sIdx >= 7) {
          // Iconic tight cephalopod spiral curl at the distal tip (matching reference video!)
          const tipFrac = (sIdx - 6) / 5;
          holdPitch += tipFrac * tipFrac * 0.68;
        }
        let holdYaw = Math.cos(wavePhase * 0.75 + aIdx) * 0.08 * (1 - armExplode * 0.7) + arm.spreadBias * 0.06;

        // 2) Hero Arm R2 Showcase Arc when ARM R2 APART is active
        if (isHeroR2 && r2Exp > 0.001) {
          // Gentle horizontal inspection arc extending left across the frame with spiral tip
          const r2Pitch = -0.06 + frac * 0.16 + (sIdx >= 8 ? Math.pow((sIdx - 7) / 4, 2) * 0.52 : 0);
          const r2Yaw = 0.02 * Math.sin(sIdx * 0.4);
          holdPitch = THREE.MathUtils.lerp(holdPitch, r2Pitch, r2Exp);
          holdYaw = THREE.MathUtils.lerp(holdYaw, r2Yaw, r2Exp);
        }

        // 3) Hydrodynamic Streamlined Bundle Posture (JETTING & DEPARTING)
        // Tentacles pitch downward (-Y) into a trailing propulsion cone and undulate with travelling thrust wave
        const streamWave = Math.sin(wTime * 5.2 - sIdx * 0.55 + aIdx * 0.35);
        const targetDownPitch = sIdx === 0 ? 1.18 : 0.06 + streamWave * 0.07 * (0.4 + frac);
        const streamYaw = -arm.spreadBias * 0.08 + streamWave * 0.04;

        const finalPitch = THREE.MathUtils.lerp(holdPitch, targetDownPitch, streamBundle);
        const finalYaw = THREE.MathUtils.lerp(holdYaw, streamYaw, streamBundle);

        // Apply incremental joint rotation
        _e1.set(finalPitch, finalYaw, 0, 'YXZ');
        _q2.setFromEuler(_e1);
        _q1.multiply(_q2);

        // Axial step along segment forward (+Z) — expands when exploded!
        const axialGap = armExplode * (isHeroR2 && r2Exp > fullExp ? 0.36 : 0.28);
        const stepDist = seg.length + axialGap;

        // Advance cursor to segment center
        _v2.set(0, 0, stepDist * 0.5).applyQuaternion(_q1);
        _v1.add(_v2);

        // Position & orient segment group
        seg.segGroup.position.copy(_v1);
        seg.segGroup.quaternion.copy(_q1);

        // Advance cursor to segment distal end for next segment
        _v1.add(_v2);

        // 4) Sub-Assembly Radial Disassembly inside each segment (ARM R2 APART & TEARDOWN)
        // Outer white ceramic shell lifts dorsally (+Y), suction wheels drop ventrally (-Y),
        // ball joint separates axially (-Z)
        const cascade = THREE.MathUtils.clamp((armExplode * 1.25 - frac * 0.22), 0, 1);
        const easeExp = cascade * cascade * (3 - 2 * cascade);

        seg.outerLinkGroup.position.set(0, easeExp * (0.52 + seg.radius * 0.65), 0);
        seg.outerLinkGroup.rotation.x = easeExp * 0.14;

        seg.suctionGroup.position.set(0, -easeExp * (0.46 + seg.radius * 0.55), 0);
        seg.ballJointGroup.position.set(0, -easeExp * 0.08, -easeExp * 0.18);
        seg.innerSpineGroup.position.set(0, 0, 0);
      }
    }

    // 7. Hydrodynamic Vortex Wake Rings during JETTING / DEPARTING
    const wakeActive = Math.max(jet, dep);
    for (let i = 0; i < this.wakeRings.length; i++) {
      const wr = this.wakeRings[i];
      if (wakeActive < 0.05) {
        wr.mesh.visible = false;
        continue;
      }
      wr.mesh.visible = true;
      const life = ((wTime * 0.9 + wr.phaseOffset) % 1.0);
      const scale = 0.65 + life * 2.4;
      wr.mesh.scale.setScalar(scale);
      wr.mesh.position.set(0, -1.1 - life * 3.6, 0);
      wr.mat.opacity = (1.0 - life) * life * 0.55 * wakeActive;
    }
  }
}
