// Contrast-Engineered Pixel Cat Engine for GPUI Mods (Light & Dark Ayu Calm)
// Exact port of demo.html's 28x28 Captain Calico & 20x20 6-coat Crew Cat grids
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";

export function hashSeed(str = "") {
  const s = String(str);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const CREW_COATS = [
  {
    id: "tabby",
    name: "Ginger Tabby",
    baseDark: "#db9651", baseLight: "#d9944e",
    stripeDark: "#9e5c25", stripeLight: "#965722",
    belly: "#f4efe6",
    innerEar: "#d98c8c",
    eye: "#8eb379",
    needsDarkRim: false
  },
  {
    id: "tuxedo",
    name: "Moonlit Tuxedo",
    baseDark: "#3e4859", baseLight: "#333c4b",
    stripeDark: "#2a313d", stripeLight: "#222833",
    belly: "#f5f3ed",
    innerEar: "#cf8282",
    eye: "#d4a66a",
    needsDarkRim: true,
    rimColor: "#6c7a94"
  },
  {
    id: "silver",
    name: "Silver Mackerel",
    baseDark: "#9ba8ba", baseLight: "#96a3b5",
    stripeDark: "#535f73", stripeLight: "#4e596b",
    belly: "#eef1f6",
    innerEar: "#d48a8a",
    eye: "#75b5aa",
    needsDarkRim: false
  },
  {
    id: "siamese",
    name: "Seal Point",
    baseDark: "#e3d5be", baseLight: "#dfd0b8",
    stripeDark: "#5e4a3f", stripeLight: "#57443a",
    belly: "#efe6d5",
    innerEar: "#8a6d5e",
    eye: "#73a7c4",
    needsDarkRim: true,
    rimColor: "#8c7568"
  },
  {
    id: "tortie",
    name: "Amber Tortie",
    baseDark: "#594a44", baseLight: "#544641",
    stripeDark: "#db9648", stripeLight: "#d48d3f",
    patchHoney: "#ebd0a4",
    belly: "#e8d5b5",
    innerEar: "#cf847c",
    eye: "#8eb379",
    needsDarkRim: true,
    rimColor: "#7d6a63"
  },
  {
    id: "mist",
    name: "Blue-Cream Mist",
    baseDark: "#7890ab", baseLight: "#748ca6",
    stripeDark: "#e6d4b5", stripeLight: "#dec9a6",
    belly: "#f4f1ea",
    innerEar: "#d69292",
    eye: "#d4a66a",
    needsDarkRim: false
  }
];

function createGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

function rect(grid, x, y, w, h, color) {
  const size = grid.length;
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      if (px >= 0 && px < size && py >= 0 && py < size) {
        grid[py][px] = color;
      }
    }
  }
}

function px(grid, x, y, color) {
  const size = grid.length;
  if (x >= 0 && x < size && y >= 0 && y < size) {
    grid[y][x] = color;
  }
}

function applySilhouetteOutline(bodyGrid, isDark) {
  const size = bodyGrid.length;
  const out = bodyGrid.map((row) => row.slice());
  const outlineHex = isDark ? "#11151c" : "#282e3a";
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (bodyGrid[y][x] !== null) continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < size && ny >= 0 && ny < size && bodyGrid[ny][nx] !== null) {
          out[y][x] = outlineHex;
          break;
        }
      }
    }
  }
  return out;
}

// 28x28 Captain Calico Cat (for Captain's Bridge card)
export function buildCaptainCatGrid(mode = "attended", frame = 0, isDark = true) {
  const body = createGrid(28);
  const snow = "#f4f1ea";
  const snowShade = "#dfd9ce";
  const blackPatch = isDark ? "#333c4d" : "#2b3240";
  const blackRim = "#687791";
  const ochre = "#d99b43";
  const ochreLight = "#ebb360";
  const pinkEar = "#d98c8c";
  const nosePink = "#d47874";
  const mouthSlate = "#525b6b";

  // Left Ear (x=5..9, y=2..8)
  px(body, 6, 2, isDark ? blackRim : blackPatch);
  rect(body, 5, 3, 3, 1, blackPatch);
  if (isDark) px(body, 5, 3, blackRim);
  rect(body, 5, 4, 4, 2, blackPatch);
  rect(body, 5, 6, 5, 2, blackPatch);
  rect(body, 6, 5, 2, 2, pinkEar);

  // Right Ear (x=18..22, y=2..8)
  px(body, 21, 2, ochreLight);
  rect(body, 20, 3, 3, 1, ochre);
  rect(body, 19, 4, 4, 2, ochre);
  rect(body, 18, 6, 5, 2, ochre);
  rect(body, 20, 5, 2, 2, pinkEar);

  // Jaunty Captain Cap
  rect(body, 11, 2, 6, 1, isDark ? "#4a5b78" : "#364359");
  rect(body, 10, 3, 8, 2, "#364359");
  rect(body, 13, 3, 2, 2, "#d4a66a");
  rect(body, 10, 5, 8, 1, "#222834");

  // Rounded Feline Head & Cheek Puffs
  rect(body, 6, 7, 16, 2, snow);
  rect(body, 5, 9, 18, 3, snow);
  rect(body, 4, 12, 20, 3, snow);
  rect(body, 6, 15, 16, 2, snow);

  // Calico Head Patches
  rect(body, 6, 7, 5, 3, blackPatch);
  rect(body, 5, 9, 3, 2, blackPatch);
  if (isDark) px(body, 5, 9, blackRim);
  rect(body, 18, 7, 4, 3, ochre);
  rect(body, 20, 10, 3, 2, ochre);

  // Expressive Eyes
  if (mode === "afk") {
    rect(body, 8, 11, 3, 1, "#2b3240");
    rect(body, 17, 11, 3, 1, "#2b3240");
  } else if (mode === "quiet") {
    rect(body, 8, 10, 3, 1, "#364359");
    rect(body, 17, 10, 3, 1, "#364359");
    rect(body, 8, 11, 3, 2, "#8eb379");
    px(body, 9, 11, "#182029");
    rect(body, 17, 11, 3, 2, "#8eb379");
    px(body, 18, 11, "#182029");
  } else {
    rect(body, 8, 10, 3, 3, "#8eb379");
    rect(body, 9, 10, 1, 3, "#182029");
    px(body, 8, 10, "#ffffff");

    rect(body, 17, 10, 3, 3, "#8eb379");
    rect(body, 18, 10, 1, 3, "#182029");
    px(body, 17, 10, "#ffffff");
  }

  // Pink Nose + Clean Symmetrical 'w' Mouth
  rect(body, 13, 12, 2, 1, nosePink);
  px(body, 13, 13, mouthSlate);
  px(body, 14, 13, mouthSlate);
  px(body, 11, 13, mouthSlate);
  px(body, 12, 14, mouthSlate);
  px(body, 15, 14, mouthSlate);
  px(body, 16, 13, mouthSlate);

  // Mode-Specific Body + Collar Bell + Tail
  if (mode === "afk") {
    rect(body, 8, 17, 12, 1, "#b85d56");
    rect(body, 13, 17, 2, 2, "#d4a66a");
    rect(body, 6, 18, 16, 6, snow);
    rect(body, 6, 19, 4, 4, blackPatch);
    rect(body, 17, 18, 5, 4, ochre);
    rect(body, 9, 23, 10, 2, snowShade);
  } else {
    rect(body, 8, 17, 12, 1, "#b85d56");
    rect(body, 13, 17, 2, 2, "#d4a66a");
    px(body, 13, 17, "#fff3d1");

    rect(body, 7, 18, 14, 7, snow);
    rect(body, 7, 20, 3, 4, blackPatch);
    rect(body, 17, 19, 4, 4, ochre);

    rect(body, 9, 24, 4, 2, snow);
    rect(body, 15, 24, 4, 2, snow);
    px(body, 13, 24, snowShade);
    px(body, 14, 24, snowShade);

    const tailLift = frame % 2 === 1 ? -1 : 0;
    rect(body, 21, 22, 3, 2, ochre);
    rect(body, 23, 19 + tailLift, 2, 3, blackPatch);
    if (isDark) px(body, 24, 19 + tailLift, blackRim);
    rect(body, 22, 17 + tailLift, 2, 2, snow);
  }

  if (mode === "quiet") {
    rect(body, 3, 9, 2, 4, "#73a7c4");
    rect(body, 23, 9, 2, 4, "#73a7c4");
    px(body, 4, 7, "#5882a1");
    px(body, 23, 7, "#5882a1");
  }

  const outlined = applySilhouetteOutline(body, isDark);

  const whiskerHex = isDark ? "#9aa7bd" : "#434c5e";
  rect(outlined, 1, 12, 3, 1, whiskerHex);
  rect(outlined, 1, 14, 3, 1, whiskerHex);
  rect(outlined, 24, 12, 3, 1, whiskerHex);
  rect(outlined, 24, 14, 3, 1, whiskerHex);

  if (mode === "afk") {
    const zy = frame % 2 === 0 ? 2 : 1;
    rect(outlined, 23, zy, 3, 1, "#d4a66a");
    px(outlined, 24, zy + 1, "#d4a66a");
    rect(outlined, 23, zy + 2, 3, 1, "#d4a66a");
  }

  return outlined;
}

// 20x20 Captain Calico Mini (for Crew Tree & Bearings rows)
export function buildCaptainMiniGrid(mode = "attended", frame = 0, isDark = true) {
  const body = createGrid(20);
  const snow = "#f4f1ea";
  const blackPatch = isDark ? "#333c4d" : "#2b3240";
  const blackRim = "#687791";
  const ochre = "#d99b43";
  const pinkEar = "#d98c8c";

  // Pointed Calico Ears + Jaunty Cap
  px(body, 5, 2, isDark ? blackRim : blackPatch);
  rect(body, 4, 3, 3, 2, blackPatch);
  px(body, 5, 4, pinkEar);

  px(body, 14, 2, ochre);
  rect(body, 13, 3, 3, 2, ochre);
  px(body, 14, 4, pinkEar);

  rect(body, 7, 2, 6, 3, "#364359");
  rect(body, 9, 2, 2, 2, "#d4a66a");
  rect(body, 7, 4, 6, 1, "#222834");

  // Rounded Snow Head + Calico Patches
  rect(body, 4, 5, 12, 6, snow);
  rect(body, 3, 8, 14, 3, snow);
  rect(body, 4, 5, 3, 3, blackPatch);
  rect(body, 13, 5, 3, 3, ochre);

  // Eyes
  if (mode === "afk") {
    rect(body, 6, 8, 2, 1, "#2b3240");
    rect(body, 12, 8, 2, 1, "#2b3240");
  } else {
    rect(body, 6, 7, 2, 2, "#8eb379");
    px(body, 7, 7, "#151a22");
    rect(body, 12, 7, 2, 2, "#8eb379");
    px(body, 12, 7, "#151a22");
  }
  rect(body, 9, 9, 2, 1, "#d47874");

  // Collar + Bell + Sitting Body + Tail
  rect(body, 5, 11, 10, 1, "#b85d56");
  rect(body, 9, 11, 2, 2, "#d4a66a");
  rect(body, 5, 12, 10, 5, snow);
  rect(body, 5, 13, 3, 3, blackPatch);
  rect(body, 12, 13, 3, 3, ochre);
  rect(body, 6, 16, 3, 2, snow);
  rect(body, 11, 16, 3, 2, snow);

  const ty = frame % 2 === 0 ? 13 : 12;
  rect(body, 15, 14, 2, 2, ochre);
  px(body, 16, ty, isDark ? blackRim : blackPatch);

  if (mode === "quiet") {
    rect(body, 2, 7, 1, 3, "#73a7c4");
    rect(body, 17, 7, 1, 3, "#73a7c4");
  }

  const outlined = applySilhouetteOutline(body, isDark);
  const whiskerHex = isDark ? "#94a1b8" : "#434c5e";
  px(outlined, 1, 9, whiskerHex);
  px(outlined, 18, 9, whiskerHex);
  return outlined;
}

// 20x20 High-Visibility Crew Cats (6 Coats × Actions + Idle)
export function buildCrewCatGrid(coatOrSeed = "tabby", actionId = "working-ship", frame = 0, isDark = true) {
  const byId = CREW_COATS.find((c) => c.id === coatOrSeed);
  const coat = byId || CREW_COATS[hashSeed(coatOrSeed) % CREW_COATS.length];
  const base = isDark ? coat.baseDark : coat.baseLight;
  const stripe = isDark ? coat.stripeDark : coat.stripeLight;
  const body = createGrid(20);

  const earColor = coat.id === "siamese" ? stripe : base;
  px(body, 5, 2, isDark && coat.needsDarkRim ? coat.rimColor : earColor);
  rect(body, 4, 3, 3, 2, earColor);
  px(body, 5, 4, coat.innerEar);

  px(body, 14, 2, isDark && coat.needsDarkRim ? coat.rimColor : earColor);
  rect(body, 13, 3, 3, 2, earColor);
  px(body, 14, 4, coat.innerEar);

  rect(body, 4, 5, 12, 6, base);
  rect(body, 3, 8, 14, 3, base);

  if (isDark && coat.needsDarkRim && coat.id !== "siamese") {
    rect(body, 7, 5, 6, 1, coat.rimColor);
  }

  if (coat.id === "tabby" || coat.id === "silver") {
    px(body, 9, 5, stripe);
    px(body, 10, 5, stripe);
    px(body, 8, 6, stripe);
    px(body, 11, 6, stripe);
    rect(body, 7, 9, 6, 2, coat.belly);
  } else if (coat.id === "tuxedo") {
    rect(body, 8, 8, 4, 3, coat.belly);
    rect(body, 6, 10, 8, 1, coat.belly);
  } else if (coat.id === "siamese") {
    rect(body, 6, 7, 8, 3, stripe);
  } else if (coat.id === "tortie") {
    rect(body, 10, 5, 5, 3, stripe);
    rect(body, 4, 8, 3, 2, coat.patchHoney);
  } else if (coat.id === "mist") {
    rect(body, 10, 5, 5, 3, stripe);
    rect(body, 7, 9, 6, 2, coat.belly);
  }

  if (actionId === "idle") {
    rect(body, 6, 8, 2, 1, "#151a22");
    rect(body, 12, 8, 2, 1, "#151a22");
  } else {
    rect(body, 6, 7, 2, 2, coat.eye);
    px(body, 7, 7, "#151a22");
    rect(body, 12, 7, 2, 2, coat.eye);
    px(body, 12, 7, "#151a22");
  }
  rect(body, 9, 9, 2, 1, "#d47874");

  rect(body, 5, 11, 10, 6, base);
  rect(body, 7, 11, 6, 5, coat.belly);

  if (coat.id === "tortie") {
    rect(body, 12, 12, 3, 3, stripe);
  } else if (coat.id === "siamese") {
    rect(body, 6, 15, 2, 2, stripe);
    rect(body, 12, 15, 2, 2, stripe);
  }

  if (actionId === "working-ship" || actionId === "blocked" || actionId === "idle") {
    const ty = frame % 2 === 0 ? 13 : 12;
    rect(body, 15, 14, 2, 2, earColor);
    px(body, 16, ty, isDark && coat.needsDarkRim ? coat.rimColor : earColor);
  }

  if (actionId === "working-ship") {
    const lp = frame % 2 === 0 ? 15 : 16;
    const rp = frame % 2 === 0 ? 16 : 15;
    rect(body, 6, lp, 2, 2, coat.belly);
    rect(body, 11, rp, 2, 2, coat.belly);
  } else if (actionId === "blocked") {
    const wy = frame % 2 === 0 ? 8 : 7;
    rect(body, 2, wy, 2, 4, base);
    rect(body, 2, wy, 2, 1, coat.belly);
    rect(body, 11, 15, 2, 2, coat.belly);
  } else {
    rect(body, 6, 15, 2, 2, coat.belly);
    rect(body, 11, 15, 2, 2, coat.belly);
  }

  const outlined = applySilhouetteOutline(body, isDark);

  const whiskerHex = isDark ? "#94a1b8" : "#434c5e";
  px(outlined, 1, 9, whiskerHex);
  px(outlined, 18, 9, whiskerHex);

  if (actionId === "working-ship") {
    rect(outlined, 3, 18, 13, 1, "#222834");
    rect(outlined, 4, 17, 11, 1, "#73a7c4");
    px(outlined, frame % 2 === 0 ? 6 : 11, 17, "#ffffff");
  } else if (actionId === "working-scout") {
    const sx = frame % 2 === 0 ? 12 : 13;
    rect(outlined, sx, 9, 4, 2, "#d4a66a");
    rect(outlined, sx + 4, 8, 2, 4, "#364359");
    rect(outlined, sx + 5, 9, 1, 2, "#75b5aa");
  } else if (actionId === "blocked") {
    const by = frame % 2 === 0 ? 2 : 1;
    rect(outlined, 16, by, 3, 6, "#222834");
    rect(outlined, 17, by + 1, 1, 2, "#d4a66a");
    px(outlined, 17, by + 4, "#d4a66a");
  } else if (actionId === "parked") {
    rect(outlined, 15, 8, 1, 9, isDark ? "#9aa7bd" : "#434c5e");
    const fx = frame % 2 === 0 ? 16 : 15;
    rect(outlined, fx, 8, 3, 4, "#a88ec2");
    rect(outlined, 14, 16, 5, 2, "#73a7c4");
  } else if (actionId === "done") {
    const fy = frame % 2 === 0 ? 12 : 11;
    rect(outlined, 12, fy, 5, 3, "#8eb379");
    rect(outlined, 17, fy - 1, 2, 5, "#8eb379");
    px(outlined, 13, fy + 1, "#182029");
  }

  return outlined;
}

// Render NxN color matrix into batched GPUI horizontal run-length quads (integer scales only)
export function renderGrid(grid, scale = 2) {
  const s = Math.max(1, Math.round(scale));
  const h = grid.length;
  const w = grid[0]?.length || 0;
  const box = v_flex().w(w * s).h(h * s).flex_shrink_0();

  for (let y = 0; y < h; y++) {
    const row = grid[y];
    const rowEl = h_flex().w(w * s).h(s);
    let x = 0;
    while (x < w) {
      const hex = row[x];
      let runLen = 1;
      while (x + runLen < w && row[x + runLen] === hex) {
        runLen++;
      }
      const seg = div().w(runLen * s).h(s);
      rowEl.child(hex ? seg.bg(hex) : seg);
      x += runLen;
    }
    box.child(rowEl);
  }
  return box;
}

export function portraitFrame(catEl, size, p, highlightColor) {
  return div()
    .w(size)
    .h(size)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .bg(p.chrome)
    .border_1()
    .border_b_2()
    .border_color(highlightColor || p.border)
    .rounded(2)
    .child(catEl);
}

export function captainCatElement(mode = "attended", dark = true, frame = 0, scale = 2) {
  return renderGrid(buildCaptainCatGrid(mode, frame, dark), scale);
}

export function captainMiniElement(mode = "attended", dark = true, frame = 0, scale = 2) {
  return renderGrid(buildCaptainMiniGrid(mode, frame, dark), scale);
}

export function crewCatElement(seedKey = "crew", actionId = "idle", dark = true, frame = 0, scale = 2) {
  return renderGrid(buildCrewCatGrid(seedKey, actionId, frame, dark), scale);
}
