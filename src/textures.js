import * as THREE from 'three';

/**
 * Generates high-resolution procedural PBR textures (Albedo, Bump, Roughness)
 * for the OCTO-SYNTH MK.IX ceramic armor petals, segmented tentacle links,
 * braided hydraulic core, and multi-coated sapphire optics.
 */
export function createOctopusTextures() {
  return {
    petal: makePetalTextures(),
    armLink: makeArmLinkTextures(),
    reactor: makeReactorTextures(),
    suction: makeSuctionTextures(),
  };
}

function makePetalTextures() {
  const W = 1024, H = 1024;

  // 1. Albedo Map (SRGBColorSpace)
  const cAlb = document.createElement('canvas');
  cAlb.width = W;
  cAlb.height = H;
  const g = cAlb.getContext('2d');

  // Warm aerospace ceramic base
  g.fillStyle = '#f4f2ed';
  g.fillRect(0, 0, W, H);

  // Subtle surface variation bands
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(255,255,255,0.35)');
  grad.addColorStop(0.5, 'rgba(240,237,230,0.0)');
  grad.addColorStop(1, 'rgba(210,205,196,0.45)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Dark panel seam grid lines
  g.strokeStyle = '#1e2024';
  g.lineWidth = 6;
  // Vertical center seam & border seams
  g.strokeRect(18, 18, W - 36, H - 36);

  // Horizontal structural ribs
  const ribY = [180, 440, 720, 890];
  for (const y of ribY) {
    g.beginPath();
    g.moveTo(18, y);
    g.lineTo(W - 18, y);
    g.stroke();
  }

  // Vertical sub-panel division
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(W * 0.5, 180);
  g.lineTo(W * 0.5, 890);
  g.stroke();

  // Recessed dark carbon inspection port / vent slot
  g.fillStyle = '#1b1d21';
  g.fillRect(92, 230, 340, 155);
  g.strokeStyle = '#2d3138';
  g.lineWidth = 4;
  g.strokeRect(92, 230, 340, 155);

  // Internal orange/copper actuator block visible inside inspection port
  g.fillStyle = '#d94e1f';
  g.fillRect(116, 315, 292, 54);
  g.fillStyle = '#141619';
  for (let x = 136; x < 390; x += 48) {
    g.fillRect(x, 328, 22, 28);
  }

  // Tactical hazard orange accent stripe on right panel
  g.fillStyle = '#d94e1f';
  g.fillRect(W - 240, 475, 175, 44);
  g.fillStyle = '#1c1e22';
  g.fillRect(W - 240, 530, 110, 14);

  // Micro-rivet fastener rows along all panel seams
  g.fillStyle = '#22252a';
  const drawRivetRow = (x0, y0, x1, y1, count) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const rx = x0 + (x1 - x0) * t;
      const ry = y0 + (y1 - y0) * t;
      g.beginPath();
      g.arc(rx, ry, 6.2, 0, Math.PI * 2);
      g.fill();
    }
  };

  drawRivetRow(46, 46, 46, H - 46, 22);
  drawRivetRow(W - 46, 46, W - 46, H - 46, 22);
  drawRivetRow(W * 0.5 - 26, 205, W * 0.5 - 26, 865, 14);
  drawRivetRow(W * 0.5 + 26, 205, W * 0.5 + 26, 865, 14);
  for (const y of ribY) {
    drawRivetRow(68, y - 22, W - 68, y - 22, 16);
    drawRivetRow(68, y + 22, W - 68, y + 22, 16);
  }

  // Larger circular dark telemetry ports (matching reference head dome dots)
  const portCoords = [
    [680, 290, 22],
    [760, 320, 15],
    [620, 620, 20],
    [220, 560, 18],
    [310, 640, 12],
    [730, 810, 19],
  ];
  for (const [px, py, pr] of portCoords) {
    g.fillStyle = '#181a1e';
    g.beginPath();
    g.arc(px, py, pr, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#8b8880';
    g.lineWidth = 2.5;
    g.stroke();
  }

  // Precision engineering stencil markings
  g.fillStyle = '#383b42';
  g.font = '700 22px monospace';
  g.fillText('OCTO-IX // MANTLE SHELL', 95, 130);
  g.font = '600 17px monospace';
  g.fillStyle = '#6e6b64';
  g.fillText('TI-CERAMIC 420-BAR · LOCK-A', 95, 156);
  g.fillText('REV 09.4 // PRESSURE SEALED', 555, 685);

  // 2. Bump & Roughness Map (Linear / NoColorSpace)
  const cBump = document.createElement('canvas');
  cBump.width = W;
  cBump.height = H;
  const gb = cBump.getContext('2d');
  gb.fillStyle = '#cccccc';
  gb.fillRect(0, 0, W, H);

  // Seams recessed (darker in bump)
  gb.strokeStyle = '#222222';
  gb.lineWidth = 8;
  gb.strokeRect(18, 18, W - 36, H - 36);
  for (const y of ribY) {
    gb.beginPath();
    gb.moveTo(18, y);
    gb.lineTo(W - 18, y);
    gb.stroke();
  }
  gb.beginPath();
  gb.moveTo(W * 0.5, 180);
  gb.lineTo(W * 0.5, 890);
  gb.stroke();
  gb.fillStyle = '#151515';
  gb.fillRect(92, 230, 340, 155);

  const albedoTex = new THREE.CanvasTexture(cAlb);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = 8;

  const bumpTex = new THREE.CanvasTexture(cBump);
  bumpTex.colorSpace = THREE.NoColorSpace;
  bumpTex.anisotropy = 8;

  return { map: albedoTex, bumpMap: bumpTex };
}

function makeArmLinkTextures() {
  const W = 512, H = 512;
  const cAlb = document.createElement('canvas');
  cAlb.width = W;
  cAlb.height = H;
  const g = cAlb.getContext('2d');

  // Ceramic white armor shell
  g.fillStyle = '#f3f1ec';
  g.fillRect(0, 0, W, H);

  // Dark edge bands at top and bottom of link cylinder
  g.fillStyle = '#23262b';
  g.fillRect(0, 0, W, 26);
  g.fillRect(0, H - 26, W, 26);

  // Longitudinal seam lines
  g.strokeStyle = '#24272c';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, H * 0.5);
  g.lineTo(W, H * 0.5);
  g.stroke();

  g.beginPath();
  g.moveTo(W * 0.5, 26);
  g.lineTo(W * 0.5, H - 26);
  g.stroke();

  // Dark recessed actuator window slot on the armor link
  g.fillStyle = '#181a1e';
  g.fillRect(68, 110, 135, 72);
  g.fillStyle = '#d94e1f';
  g.fillRect(82, 134, 46, 24);

  // Orange hazard stripe + dark technical bars on opposite side
  g.fillStyle = '#d94e1f';
  g.fillRect(310, 310, 120, 22);
  g.fillStyle = '#22252a';
  g.fillRect(310, 342, 76, 10);

  // Micro-rivets along link perimeter
  g.fillStyle = '#25282e';
  for (let x = 28; x < W; x += 44) {
    g.beginPath();
    g.arc(x, 44, 4.2, 0, Math.PI * 2);
    g.arc(x, H - 44, 4.2, 0, Math.PI * 2);
    g.fill();
  }
  for (let y = 74; y < H - 60; y += 52) {
    g.beginPath();
    g.arc(W * 0.5 - 18, y, 3.8, 0, Math.PI * 2);
    g.arc(W * 0.5 + 18, y, 3.8, 0, Math.PI * 2);
    g.fill();
  }

  // Bump texture (Linear / NoColorSpace)
  const cBump = document.createElement('canvas');
  cBump.width = W;
  cBump.height = H;
  const gb = cBump.getContext('2d');
  gb.fillStyle = '#d0d0d0';
  gb.fillRect(0, 0, W, H);
  gb.strokeStyle = '#252525';
  gb.lineWidth = 6;
  gb.beginPath();
  gb.moveTo(0, H * 0.5);
  gb.lineTo(W, H * 0.5);
  gb.moveTo(W * 0.5, 26);
  gb.lineTo(W * 0.5, H - 26);
  gb.stroke();
  gb.fillStyle = '#141414';
  gb.fillRect(68, 110, 135, 72);

  const map = new THREE.CanvasTexture(cAlb);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

function makeReactorTextures() {
  const W = 256, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#555555';
  g.fillRect(0, 0, W, H);

  // Diagonal braided mesh weave for hydraulic hoses
  g.strokeStyle = '#dddddd';
  g.lineWidth = 8;
  for (let i = -W; i < W * 2; i += 24) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + H, H);
    g.stroke();

    g.beginPath();
    g.moveTo(i + H, 0);
    g.lineTo(i, H);
    g.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(c);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(18, 3);
  return { bumpMap };
}

function makeSuctionTextures() {
  const W = 256, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, W, H);

  // Radial vacuum ridges
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 35, 128 + Math.sin(a) * 35);
    g.lineTo(128 + Math.cos(a) * 115, 128 + Math.sin(a) * 115);
    g.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(c);
  bumpMap.colorSpace = THREE.NoColorSpace;
  return { bumpMap };
}
