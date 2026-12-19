import * as THREE from 'three';

/**
 * Generates a crisp, glowing radial particle sprite texture.
 */
export function createGlowSpriteTexture(innerColor = '#ffffff', midColor = '#ff7eb9', outerColor = 'rgba(255,126,185,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.22, midColor);
  g.addColorStop(0.55, outerColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a high-DPI CanvasTexture sprite atlas of multilingual phrases
 * (optionally personalized with `{name}`) for instanced micro-typography.
 */
export function createTextAtlas(languages, name, options = {}) {
  const {
    cols = 4,
    rows = 8,
    cellWidth = 512,
    cellHeight = 128,
    fontSize = 38,
    includeNameEvery = 3,
    primaryColor = '#ffe9f4',
    glowColor = 'rgba(255, 110, 180, 0.85)',
  } = options;

  const totalCells = cols * rows;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cellWidth;
  canvas.height = rows * cellHeight;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < totalCells; i++) {
    const entry = languages[i % languages.length];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = col * cellWidth + cellWidth / 2;
    const cy = row * cellHeight + cellHeight / 2;

    const showName = name && i % includeNameEvery === 0;
    const phrase = showName ? `${entry.text}, ${name}` : entry.text;

    // Fit long strings cleanly inside cell width
    let size = fontSize;
    ctx.font = `500 ${size}px "Cormorant Garamond", "Inter", "Segoe UI", system-ui, sans-serif`;
    const maxW = cellWidth - 46;
    const measured = ctx.measureText(phrase).width;
    if (measured > maxW) {
      size = Math.max(20, Math.floor((size * maxW) / measured));
      ctx.font = `500 ${size}px "Cormorant Garamond", "Inter", "Segoe UI", system-ui, sans-serif`;
    }

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = primaryColor;
    ctx.fillText(phrase, cx, cy);
    // Double pass for luminous core
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.82;
    ctx.fillText(phrase, cx, cy);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  return { texture, cols, rows, totalCells };
}

/**
 * Renders a single crisp hero phrase texture for dramatic macro camera fly-ins.
 */
export function createHeroPhraseTexture(entry, name, accentHex = '#ff8ec6') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const mainText = name ? `${entry.text}, ${name}` : entry.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Fit main phrase
  let mainSize = 68;
  ctx.font = `500 ${mainSize}px "Cormorant Garamond", "Inter", "Segoe UI", system-ui, sans-serif`;
  const w = ctx.measureText(mainText).width;
  if (w > 930) {
    mainSize = Math.max(34, Math.floor((mainSize * 930) / w));
    ctx.font = `500 ${mainSize}px "Cormorant Garamond", "Inter", "Segoe UI", system-ui, sans-serif`;
  }

  ctx.save();
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#fff5fa';
  ctx.fillText(mainText, 512, 108);
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(mainText, 512, 108);
  ctx.restore();

  // Subtle language label underneath
  const sub = entry.roman ? `${entry.lang} · ${entry.roman}` : entry.lang;
  ctx.font = `400 24px "JetBrains Mono", "Inter", monospace`;
  ctx.fillStyle = 'rgba(255, 210, 232, 0.72)';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 10;
  ctx.fillText(sub.toUpperCase(), 512, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Recursively disposes Three.js geometries, materials, and textures on unmount.
 */
export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((mat) => {
        if (mat.map) mat.map.dispose();
        if (mat.alphaMap) mat.alphaMap.dispose();
        if (mat.emissiveMap) mat.emissiveMap.dispose();
        if (mat.uniforms) {
          Object.values(mat.uniforms).forEach((u) => {
            if (u && u.value && u.value.isTexture) {
              u.value.dispose();
            }
          });
        }
        mat.dispose();
      });
    }
  });
}
