import * as THREE from 'three';

const _wp = new THREE.Vector3();
const _ndc = new THREE.Vector3();
const _ringPt = new THREE.Vector3();

/**
 * Mode-specific 3D Callout definitions matching and upgrading the reference video.
 */
const MODE_CALLOUTS = {
  HOLDING: [
    { key: 'shellPetal', idx: '01', name: 'MANTLE SHELL', spec: 'TI-CERAMIC PETALS · ×8', side: 'right', dy: -45 },
    { key: 'outerRing', idx: '02', name: 'STEREO OPTICS', spec: 'SAPPHIRE TELE-POD · ×2', side: 'right', dy: 30 },
    { key: 'outerLink', idx: '03', name: 'ARTICULATED ARM R2', spec: '12-LINK HYDRO-CHAIN', side: 'left', dy: -20 },
  ],
  JETTING: [
    { key: 'shellPetal', idx: '01', name: 'HYDRO-MANTLE', spec: 'STREAMLINE PITCH · −52°', side: 'left', dy: -55 },
    { key: 'armHub', idx: '02', name: 'SIPHON THRUST NOZZLE', spec: 'PEAK VELOCITY · 3.4 M/S', side: 'left', dy: 45 },
    { key: 'suctionWheel', idx: '03', name: 'BUNDLED ARMS ×8', spec: 'LOW-DRAG RECOVERY STROKE', side: 'right', dy: 25 },
  ],
  OPTICS_OPEN: [
    { key: 'iris', idx: '01', name: 'IRIS', spec: '8-BLADE APERTURE · F/1.4', side: 'right', dy: -75 },
    { key: 'retina', idx: '02', name: 'RETINA', spec: 'SAPPHIRE SENSOR · 120 FPS', side: 'right', dy: -15 },
    { key: 'outerRing', idx: '03', name: 'OUTER RING', spec: 'ANODIZED CU-TI · Ø 92 MM', side: 'right', dy: 45 },
    { key: 'eyeSocket', idx: '04', name: 'EYE SOCKET', spec: '2-AXIS GIMBAL COLLAR', side: 'right', dy: 105 },
  ],
  MANTLE_OPEN: [
    { key: 'reactorCore', idx: '01', name: 'REACTOR CORE', spec: 'BRAIDED HYDRAULIC MANIFOLD', side: 'right', dy: -75 },
    { key: 'shellPetal', idx: '02', name: 'SHELL PETAL', spec: 'DEPLOYED 66° · ×8 PLATES', side: 'right', dy: 55 },
    { key: 'driveGuard', idx: '03', name: 'DRIVE GUARD', spec: 'EQUATORIAL SEAL RING', side: 'left', dy: -65 },
    { key: 'pumpCore', idx: '04', name: 'PUMP CORE', spec: '8-CYLINDER RADIAL DRIVE', side: 'left', dy: 5 },
    { key: 'glassPort', idx: '05', name: 'GLASS PORT', spec: 'OPTICAL PRESSURE DOME', side: 'left', dy: 75 },
  ],
  ARM_R2_APART: [
    { key: 'outerLink', idx: '01', name: 'OUTER LINK', spec: 'CERAMIC ARMOR CASING · ×12', side: 'left', dy: -90 },
    { key: 'suctionWheel', idx: '02', name: 'SUCTION WHEEL', spec: 'CRIMSON VACUUM CUP · ×20', side: 'left', dy: -15 },
    { key: 'spiralTip', idx: '03', name: 'SPIRAL TIP', spec: 'LOGARITHMIC DISTAL CURL', side: 'left', dy: 55 },
    { key: 'ballJoint', idx: '04', name: 'BALL JOINT', spec: '3-DOF SPHERICAL COUPLER', side: 'left', dy: 120 },
    { key: 'rootActuator', idx: '05', name: 'ROOT ACTUATOR', spec: 'SHOULDER GIMBAL · 140 N·M', side: 'right', dy: 30 },
  ],
  TEARDOWN: [
    { key: 'reactorCore', idx: '01', name: 'PUMP CORE', spec: 'CENTRAL HYDRAULIC MANIFOLD', side: 'right', dy: -110 },
    { key: 'teardownOptics', idx: '02', name: 'OPTICS', spec: '5-STAGE TELE-BARREL · ×2', side: 'right', dy: -30 },
    { key: 'armHub', idx: '03', name: 'ARM HUB', spec: '8-PORT RADIAL CHASSIS', side: 'right', dy: 45 },
    { key: 'teardownSuction', idx: '04', name: 'SUCTION WHEELS', spec: 'VACUUM ACTUATORS · ×192', side: 'right', dy: 120 },
    { key: 'teardownArmLinks', idx: '05', name: 'ARM LINKS', spec: 'CERAMIC SUB-SHELLS · ×96', side: 'left', dy: -25 },
    { key: 'shellPetal', idx: '06', name: 'SHELL PETALS', spec: 'DORSAL ARMOR PLATES · ×8', side: 'left', dy: -105 },
  ],
  DEPARTING: [
    { key: 'shellPetal', idx: '01', name: 'CRUISE VECTOR', spec: 'HORIZONTAL TRAVERSE · +64°', side: 'right', dy: -50 },
    { key: 'outerLink', idx: '02', name: 'TRAILING WAVE', spec: '5.2 HZ PROPULSION ENVELOPE', side: 'left', dy: 35 },
  ],
};

export class EngineeringOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.showLabels = true;
    this.showOrbitRings = true;
    this.theme = 'alabaster'; // 'alabaster' | 'graphite' | 'blueprint'
    this.modeTransitionTime = 0;
    this.currentMode = 'HOLDING';
  }

  setMode(mode, nowSeconds) {
    if (this.currentMode !== mode) {
      this.currentMode = mode;
      this.modeTransitionTime = nowSeconds;
    }
  }

  resize(width, height, dpr) {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  _project3D(worldPos, camera) {
    _ndc.copy(worldPos).project(camera);
    const x = (_ndc.x * 0.5 + 0.5) * this.width;
    const y = (-_ndc.y * 0.5 + 0.5) * this.height;
    return [x, y, _ndc.z];
  }

  /**
   * Draws a 3D circle in world coordinates projected onto the 2D HUD canvas
   * (matching the delicate technical orbital arcs in the reference video).
   */
  _drawProjectedArc(camera, center, radius, normalAxis, startAngle, endAngle, strokeStyle, lineWidth = 1, dashed = false) {
    const g = this.ctx;
    const steps = 72;
    g.save();
    g.strokeStyle = strokeStyle;
    g.lineWidth = lineWidth;
    if (dashed) g.setLineDash([5, 6]);

    g.beginPath();
    let started = false;
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + (i / steps) * (endAngle - startAngle);
      const c = Math.cos(a) * radius;
      const s = Math.sin(a) * radius;

      if (normalAxis === 'Y') {
        _ringPt.set(center.x + c, center.y, center.z + s);
      } else if (normalAxis === 'Z') {
        _ringPt.set(center.x + c, center.y + s, center.z);
      } else {
        _ringPt.set(center.x, center.y + c, center.z + s);
      }

      const [px, py, pz] = this._project3D(_ringPt, camera);
      if (pz > 1.0 || pz < -1.0) {
        started = false;
        continue;
      }
      if (!started) {
        g.moveTo(px, py);
        started = true;
      } else {
        g.lineTo(px, py);
      }
    }
    g.stroke();
    g.restore();
  }

  render(t, camera, rig) {
    const g = this.ctx;
    const W = this.width;
    const H = this.height;
    if (!W || !H) return;

    g.save();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    const isLight = this.theme === 'alabaster';
    const isBlueprint = this.theme === 'blueprint';

    const inkPrimary = isLight ? '#181a1f' : isBlueprint ? '#e2f1ff' : '#f2efe9';
    const inkSecondary = isLight ? '#5a5e68' : isBlueprint ? '#7ab8f5' : '#9ca2ae';
    const accentColor = isBlueprint ? '#38bdf8' : '#d94e1f';
    const lineStroke = isLight ? 'rgba(24, 26, 31, 0.42)' : isBlueprint ? 'rgba(56, 189, 248, 0.5)' : 'rgba(242, 239, 233, 0.45)';
    const arcStroke = isLight ? 'rgba(24, 26, 31, 0.17)' : isBlueprint ? 'rgba(56, 189, 248, 0.25)' : 'rgba(242, 239, 233, 0.18)';
    const arcAccent = isLight ? 'rgba(217, 78, 31, 0.32)' : 'rgba(217, 78, 31, 0.42)';
    const plateBg = isLight ? 'rgba(245, 242, 235, 0.86)' : isBlueprint ? 'rgba(10, 25, 47, 0.84)' : 'rgba(18, 20, 24, 0.84)';

    // 1. Draw 3D Technical Orbital Calibration Rings & Perspective Arcs
    if (this.showOrbitRings) {
      const rootPos = rig.root.position;
      const teardownExp = rig.state.fullTeardown;
      const r2Exp = rig.state.armR2Explode;
      const mOpen = rig.state.mantleOpen;

      // Lower equatorial station-keeping ring (visible in HOLDING, OPTICS OPEN, ARM R2 APART, TEARDOWN)
      const baseCenter = _wp.set(rootPos.x, -1.55 - teardownExp * 0.4, rootPos.z);
      this._drawProjectedArc(camera, baseCenter, 2.35 + teardownExp * 0.9, 'Y', -0.4, Math.PI * 1.35, arcStroke, 1.15, false);
      this._drawProjectedArc(camera, baseCenter, 2.65 + teardownExp * 1.1, 'Y', 0.2, Math.PI * 0.95, arcStroke, 0.9, true);

      // Outer sweeping vertical/orbital calibration hoop during MANTLE OPEN, ARM R2 APART, or TEARDOWN
      if (mOpen > 0.05 || r2Exp > 0.05 || teardownExp > 0.05) {
        const hoopCenter = _wp.set(rootPos.x, 0.65, rootPos.z);
        const hoopRadius = 3.4 + teardownExp * 2.1 + r2Exp * 0.8;
        this._drawProjectedArc(camera, hoopCenter, hoopRadius, 'Z', -Math.PI * 0.85, Math.PI * 0.85, arcStroke, 1.0, false);
        this._drawProjectedArc(camera, hoopCenter, hoopRadius * 0.72, 'Y', 0, Math.PI * 2, arcAccent, 1.0, true);

        // Degree ticks along outer hoop
        for (let deg = 0; deg < 360; deg += 45) {
          const rad = (deg * Math.PI) / 180 + t * 0.08;
          _ringPt.set(
            hoopCenter.x + Math.cos(rad) * hoopRadius,
            hoopCenter.y + Math.sin(rad) * hoopRadius,
            hoopCenter.z
          );
          const [tx, ty, tz] = this._project3D(_ringPt, camera);
          if (tz > -1 && tz < 1) {
            g.fillStyle = arcStroke;
            g.fillRect(tx - 2, ty - 2, 4, 4);
          }
        }
      }
    }

    // 2. Draw 3D-Anchored Technical Callout Leaders
    if (this.showLabels) {
      const defs = MODE_CALLOUTS[this.currentMode] || MODE_CALLOUTS.HOLDING;
      const elapsedSinceSwitch = Math.max(0, t - this.modeTransitionTime);

      // Compute visible stage width to the left of the right-hand control dock
      const dockEl = document.querySelector('.control-dock');
      const dockWidth = dockEl ? dockEl.offsetWidth : 314;
      const stageW = Math.max(360, W - dockWidth);

      const leftColumnX = Math.max(24, stageW * 0.035);
      const rightColumnX = Math.max(leftColumnX + 240, stageW - 228);

      // Project all active callout anchors first
      const leftItems = [];
      const rightItems = [];

      for (let i = 0; i < defs.length; i++) {
        const d = defs[i];
        const anchorObj = rig.anchors[d.key];
        if (!anchorObj) continue;

        anchorObj.getWorldPosition(_wp);
        const [ax, ay, az] = this._project3D(_wp, camera);
        if (az > 1.0 || az < -1.0) continue;

        const item = {
          ...d,
          order: i,
          ax,
          ay,
          targetY: THREE.MathUtils.clamp(ay + (d.dy || 0), 112, H - 150),
        };
        if (d.side === 'left') {
          leftItems.push(item);
        } else {
          rightItems.push(item);
        }
      }

      // Resolve vertical collisions so callout boxes never overlap
      const resolveVerticalSpacing = (list, minGap = 58) => {
        list.sort((a, b) => a.targetY - b.targetY);
        for (let iter = 0; iter < 6; iter++) {
          for (let i = 1; i < list.length; i++) {
            const diff = list[i].targetY - list[i - 1].targetY;
            if (diff < minGap) {
              const mid = (list[i].targetY + list[i - 1].targetY) * 0.5;
              list[i - 1].targetY = THREE.MathUtils.clamp(mid - minGap * 0.5, 108, H - 146);
              list[i].targetY = THREE.MathUtils.clamp(mid + minGap * 0.5, 108, H - 146);
            }
          }
        }
      };

      resolveVerticalSpacing(leftItems);
      resolveVerticalSpacing(rightItems);

      const allItems = [...leftItems, ...rightItems];

      for (const item of allItems) {
        const staggerDelay = item.order * 0.07;
        const prog = THREE.MathUtils.clamp((elapsedSinceSwitch - staggerDelay) / 0.38, 0, 1);
        // Exponential ease-out
        const ease = 1 - Math.pow(1 - prog, 3);
        if (ease <= 0.01) continue;

        const isLeft = item.side === 'left';
        const labelX = isLeft ? leftColumnX : rightColumnX;
        const labelY = item.targetY;

        // Elbow point between 3D anchor and horizontal label shelf
        const elbowX = isLeft ? labelX + 195 : labelX - 24;
        const elbowY = labelY;

        // 1) Pulsing Anchor Dot on the 3D Component
        g.save();
        g.globalAlpha = ease;

        g.fillStyle = accentColor;
        g.beginPath();
        g.arc(item.ax, item.ay, 3.4, 0, Math.PI * 2);
        g.fill();

        const pulseR = 6.5 + Math.sin(t * 3.5 + item.order) * 2.0;
        g.strokeStyle = accentColor;
        g.lineWidth = 1.1;
        g.beginPath();
        g.arc(item.ax, item.ay, pulseR, 0, Math.PI * 2);
        g.stroke();

        // 2) Animated 2-Segment Engineering Leader Line (Anchor -> Elbow -> Shelf)
        g.strokeStyle = lineStroke;
        g.lineWidth = 1.25;
        g.beginPath();
        g.moveTo(item.ax, item.ay);

        const curElbowX = THREE.MathUtils.lerp(item.ax, elbowX, ease);
        const curElbowY = THREE.MathUtils.lerp(item.ay, elbowY, ease);
        g.lineTo(curElbowX, curElbowY);

        if (ease > 0.5) {
          const shelfEase = (ease - 0.5) * 2;
          const shelfEndX = isLeft
            ? THREE.MathUtils.lerp(elbowX, labelX, shelfEase)
            : THREE.MathUtils.lerp(elbowX, labelX + 190, shelfEase);
          g.lineTo(shelfEndX, elbowY);
        }
        g.stroke();

        // Small square terminal tick at elbow
        g.fillStyle = inkPrimary;
        g.fillRect(curElbowX - 1.5, curElbowY - 1.5, 3, 3);

        // 3) Frosted Backing Pill & Crisp Monospace/Grotesk Typography
        const textAlpha = THREE.MathUtils.clamp((ease - 0.25) / 0.75, 0, 1);
        if (textAlpha > 0.01) {
          g.globalAlpha = textAlpha;
          const slideX = (1 - textAlpha) * (isLeft ? -10 : 10);
          const boxX = labelX + slideX;

          // Measure text for clean backing plate
          g.font = '700 12px "JBMono", monospace';
          const titleW = g.measureText(`${item.idx} · ${item.name}`).width;
          g.font = '500 10.5px "JBMono", monospace';
          const specW = g.measureText(item.spec).width;
          const plateW = Math.max(titleW, specW) + 22;

          g.fillStyle = plateBg;
          g.fillRect(boxX - 6, labelY - 24, plateW, 42);

          // 1px accent indicator tick
          g.fillStyle = accentColor;
          g.fillRect(boxX - 6, labelY - 24, 3, 42);

          // Index + Part Name
          g.fillStyle = accentColor;
          g.font = '700 11px "JBMono", monospace';
          g.fillText('■', boxX + 4, labelY - 9);

          g.fillStyle = inkPrimary;
          g.font = '700 12px "JBMono", monospace';
          g.fillText(`${item.idx}  ${item.name}`, boxX + 16, labelY - 9);

          // Technical Spec Subtitle
          g.fillStyle = inkSecondary;
          g.font = '500 10.5px "JBMono", monospace';
          g.fillText(item.spec, boxX + 16, labelY + 11);
        }

        g.restore();
      }
    }

    g.restore();
  }
}
