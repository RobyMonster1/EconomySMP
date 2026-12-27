/*
  ECONOMYSMP — INSULA-PIAȚĂ (scena din hero)
  Scenă voxel originală, desenată pe canvas la rezoluție mică și mărită fără netezire.
*/
(() => {
  const canvas = document.getElementById("island");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height, OX = W / 2 - 8, OY = 84;
  const N = 13;

  // culori: [sus, stânga, dreapta]
  const MAT = {
    moss: ["#58ad8f", "#3b8773", "#2f7064"], mossB: ["#6bbd9c", "#3b8773", "#2f7064"],
    clay: ["#b4644a", "#97503d", "#7a3f35"], rock: ["#66607a", "#524d66", "#403c54"],
    path: ["#e6cf9c", "#c0a26f", "#a0835a"], stone: ["#efe6d0", "#cfc3ab", "#aea18e"],
    roof: ["#40639c", "#314e80", "#263d68"], wood: ["#a8714a", "#855638", "#69432e"],
    red: ["#d9694d", "#b84f3b", "#963e33"], cream: ["#fbf2dc", "#ddd0b4", "#bdaf95"],
    gold: ["#ffd970", "#e9b23c", "#bd8427"], amber: ["#f2a65a", "#d98544", "#b56a39"],
    amberB: ["#f8b96d", "#d98544", "#b56a39"], trunk: ["#e3d6c0", "#c3b49c", "#a19280"],
    water: ["#8fd6dc", "#5fb3c4", "#4a97ae"], violet: ["#c5a5e8", "#9a78c8", "#7657a3"],
    window: ["#ffe08a", "#ffd970", "#f2bd55"]
  };

  const shade = (hex, d) => "#" + [1, 3, 5].map(i =>
    Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + d)).toString(16).padStart(2, "0")).join("");

  // câte un sprite de 16x16 pentru fiecare material
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const makeSprite = ([top, left, right]) => {
    const c = document.createElement("canvas"); c.width = c.height = 16;
    const g = c.getContext("2d");
    const dot = (x, y, col, d) => { g.fillStyle = d ? shade(col, d) : col; g.fillRect(x, y, 1, 1); };
    for (let x = 0; x < 16; x++) {
      const half = (x < 8 ? x : 15 - x) >> 1;
      const speck = () => { const r = rnd(); return r < .09 ? -12 : r > .93 ? 10 : 0; };
      for (let y = 3 - half; y <= 4 + half; y++) dot(x, y, top, speck());
      for (let y = 0; y < 8; y++) dot(x, 5 + half + y, x < 8 ? left : right, y === 0 ? 9 : speck());
    }
    return c;
  };
  const SPRITE = {};
  for (const m in MAT) SPRITE[m] = [makeSprite(MAT[m]), makeSprite(MAT[m])];

  const world = new Map();
  const key = (x, y, z) => x + "," + y + "," + z;
  const put = (x, y, z, m) => world.set(key(x, y, z), { x, y, z, m });
  const box = (x0, x1, y0, y1, z0, z1, m) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, m);
  };

  // terenul: un disc neregulat care se subțiază în jos
  const mid = (N - 1) / 2;
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    const wobble = Math.sin(x * 2.1) * .5 + Math.cos(y * 1.7) * .5;
    const r = Math.hypot(x - mid, y - mid) + wobble * .55;
    if (r < 6.7) put(x, y, 0, (x * 7 + y * 3) % 5 ? "moss" : "mossB");
    if (r < 6.3) put(x, y, -1, "clay");
    if (r < 5.2) put(x, y, -2, "clay");
    if (r < 3.9) put(x, y, -3, "rock");
    if (r < 2.5) put(x, y, -4, "rock");
    if (r < 1.2) put(x, y, -5, "violet");
  }
  // poteca și iazul
  for (let i = 4; i < 12; i++) { put(6, i, 0, "path"); if (i > 6) put(i - 1, 7, 0, "path"); }
  [[9, 9], [10, 9], [9, 10], [10, 8], [9, 8], [10, 10]].forEach(([x, y]) => put(x, y, 0, "water"));

  // trezoreria
  box(2, 5, 1, 4, 1, 4, "stone");
  box(3, 4, 4, 4, 1, 2, "wood");
  put(2, 4, 3, "window"); put(5, 4, 3, "window"); put(5, 2, 3, "window"); put(5, 3, 2, "window");
  box(1, 6, 0, 5, 5, 5, "roof"); box(2, 5, 1, 4, 6, 6, "roof"); box(3, 4, 2, 3, 7, 7, "gold");

  // taraba cu copertină în dungi
  box(8, 8, 5, 5, 1, 3, "wood"); box(11, 11, 5, 5, 1, 3, "wood"); box(8, 8, 3, 3, 1, 3, "wood"); box(11, 11, 3, 3, 1, 3, "wood");
  box(8, 11, 5, 5, 1, 1, "wood"); put(9, 5, 2, "gold"); put(10, 5, 2, "violet");
  for (let x = 8; x <= 11; x++) box(x, x, 3, 5, 4, 4, x % 2 ? "red" : "cream");

  // copaci chihlimbarii
  const tree = (x, y, h) => {
    box(x, x, y, y, 1, h, "trunk");
    box(x - 1, x + 1, y - 1, y + 1, h + 1, h + 1, "amber");
    [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([a, b]) => put(x + a, y + b, h + 2, "amberB"));
  };
  tree(2, 9, 2); tree(8, 1, 2);
  put(4, 11, 1, "gold"); put(3, 11, 1, "gold"); put(4, 10, 1, "gold"); put(4, 11, 2, "gold");

  const cubes = [...world.values()]
    .filter(c => !(world.has(key(c.x + 1, c.y, c.z)) && world.has(key(c.x, c.y + 1, c.z)) && world.has(key(c.x, c.y, c.z + 1))))
    .sort((a, b) => (a.x + a.y + a.z) - (b.x + b.y + b.z) || a.z - b.z);
  cubes.forEach(c => {
    c.sx = OX + (c.x - c.y) * 8; c.sy = OY + (c.x + c.y) * 4 - c.z * 8;
    c.v = (c.x * 5 + c.y * 3 + c.z) & 1;
    c.at = (c.z + 5) * 95 + (c.x + c.y) * 16;   // momentul în care se așază blocul
  });

  const coins = [{ x: 6, y: 9, z: 2.4, p: 0 }, { x: 8, y: 7, z: 2.2, p: 2 }, { x: 6, y: 6, z: 2.2, p: 4 }];
  const COIN_W = [8, 6, 2, 6];
  const drawCoin = (c, t) => {
    const cx = Math.round(OX + 8 + (c.x - c.y) * 8);
    const cy = Math.round(OY + (c.x + c.y) * 4 - c.z * 8 + Math.sin(t / 420 + c.p) * 2);
    const w = COIN_W[Math.floor(t / 170 + c.p) % 4], x = cx - w / 2;
    ctx.fillStyle = "#8f5a1a"; ctx.fillRect(x - 1, cy - 3, w + 2, 6); ctx.fillRect(x, cy - 4, w, 8);
    ctx.fillStyle = "#f3c14e"; ctx.fillRect(x, cy - 3, w, 6);
    ctx.fillStyle = "#ffeaa6"; ctx.fillRect(x, cy - 3, Math.max(1, w / 3), 4);
  };

  const DROP = 380;
  const frame = t => {
    ctx.clearRect(0, 0, W, H);
    for (const c of cubes) {
      const k = (t - c.at) / DROP;
      if (k <= 0) continue;
      const lift = k < 1 ? Math.round((1 - k) * (1 - k) * 34) : 0;
      ctx.drawImage(SPRITE[c.m][c.v], c.sx, c.sy - lift);
      if (c.m === "water" && k >= 1) {
        const s = Math.floor(t / 260 + c.x * 2 + c.y) % 6;
        ctx.fillStyle = "#d8f4f0"; ctx.fillRect(c.sx + 4 + s, c.sy + 3 + (s & 1), 3, 1);
      }
    }
    if (t > 1700) coins.forEach(c => drawCoin(c, t));
  };

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { frame(60000); return; }

  let visible = true, start = null, last = 0;
  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) requestAnimationFrame(loop);
  }).observe(canvas);
  function loop(now) {
    if (start === null) start = now;
    if (now - last > 40) { last = now; frame(now - start); }
    if (visible) requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
