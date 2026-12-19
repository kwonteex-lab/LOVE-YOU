/**
 * Simplified authentic world continent polygons in [lon, lat] degrees.
 * Rasterized to an equirectangular offscreen canvas for fast spherical sampling.
 */
const CONTINENT_POLYGONS = [
  // North America
  [
    [-168, 66], [-162, 55], [-140, 60], [-125, 49], [-122, 37], [-115, 31],
    [-108, 22], [-96, 16], [-84, 9], [-79, 9], [-83, 15], [-88, 21],
    [-97, 22], [-94, 29], [-82, 25], [-81, 31], [-75, 36], [-70, 42],
    [-64, 46], [-56, 48], [-64, 58], [-78, 62], [-94, 68], [-115, 70],
    [-136, 70], [-156, 71],
  ],
  // Greenland
  [
    [-52, 60], [-42, 61], [-30, 68], [-20, 76], [-24, 82], [-50, 82],
    [-68, 76], [-56, 68],
  ],
  // South America
  [
    [-79, 9], [-72, 12], [-61, 10], [-51, 2], [-42, -3], [-35, -8],
    [-39, -15], [-43, -23], [-52, -33], [-62, -41], [-67, -54], [-74, -52],
    [-73, -38], [-71, -18], [-81, -5], [-77, 4],
  ],
  // Europe
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54],
    [10, 58], [5, 62], [16, 68], [28, 71], [40, 68], [56, 68],
    [60, 55], [46, 47], [40, 43], [28, 41], [23, 37], [18, 40],
    [13, 45], [8, 44], [2, 41], [-5, 36],
  ],
  // UK & Ireland
  [
    [-6, 50], [2, 51], [0, 56], [-4, 59], [-7, 56], [-8, 52],
  ],
  // Africa
  [
    [-17, 15], [-16, 23], [-8, 35], [10, 37], [22, 32], [33, 31],
    [40, 18], [44, 12], [51, 11], [46, 2], [41, -8], [39, -18],
    [33, -28], [24, -34], [18, -34], [14, -22], [12, -10], [8, 4],
    [-4, 5], [-13, 9],
  ],
  // Madagascar
  [
    [44, -25], [48, -14], [50, -15], [47, -25],
  ],
  // Asia & Eurasia
  [
    [28, 41], [40, 43], [46, 47], [60, 55], [56, 68], [75, 72],
    [105, 76], [135, 73], [166, 68], [174, 62], [162, 55], [142, 52],
    [134, 43], [127, 36], [122, 38], [120, 31], [121, 24], [114, 21],
    [108, 17], [109, 12], [103, 2], [98, 14], [91, 22], [87, 21],
    [80, 13], [77, 8], [72, 19], [67, 25], [58, 25], [52, 27],
    [59, 22], [51, 14], [43, 13], [36, 28], [35, 36],
  ],
  // Japan
  [
    [130, 31], [135, 34], [140, 36], [145, 44], [142, 44], [137, 36], [131, 33],
  ],
  // Indonesia / Maritime SE Asia
  [
    [96, 5], [105, -6], [114, -8], [122, -8], [120, -2], [116, 4], [108, 1], [100, 1],
  ],
  // Australia
  [
    [114, -22], [122, -16], [132, -12], [142, -11], [149, -20], [153, -28],
    [149, -37], [138, -36], [128, -32], [115, -34], [113, -26],
  ],
  // New Zealand
  [
    [167, -46], [172, -41], [176, -37], [174, -35], [170, -42],
  ],
  // Cuba / Caribbean
  [
    [-84, 22], [-75, 20], [-74, 21], [-82, 23],
  ],
];

/**
 * Generates an array of spherical unit-direction vectors { x, y, z, lon, lat }
 * distributed accurately over Earth's continents.
 */
export function sampleWorldLandPoints(count, radius = 1) {
  const w = 360;
  const h = 180;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#fff';
  for (const poly of CONTINENT_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const px = ((lon + 180) / 360) * w;
      const py = ((90 - lat) / 180) * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  const points = [];
  let attempts = 0;
  const maxAttempts = count * 28;

  while (points.length < count && attempts < maxAttempts) {
    attempts++;
    // Area-uniform spherical sampling
    const u = Math.random();
    const v = Math.random();
    const lon = u * 360 - 180;
    const lat = (Math.asin(2 * v - 1) * 180) / Math.PI;

    const px = Math.min(w - 1, Math.max(0, Math.floor(((lon + 180) / 360) * w)));
    const py = Math.min(h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * h)));
    const lum = data[(py * w + px) * 4];

    if (lum > 128) {
      const phi = ((90 - lat) * Math.PI) / 180;
      const theta = ((lon + 180) * Math.PI) / 180;
      points.push({
        x: -radius * Math.sin(phi) * Math.cos(theta),
        y: radius * Math.cos(phi),
        z: radius * Math.sin(phi) * Math.sin(theta),
        lon,
        lat,
      });
    }
  }

  return points;
}
