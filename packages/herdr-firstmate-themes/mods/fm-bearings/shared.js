// Shared QuickJS-safe helpers for Firstmate x Herdr Pixel Mods (Local + SSH aware)

export function isDarkSurface(t) {
  const hex = String(t?.background || "#1c212b").replace("#", "");
  if (hex.length < 6) return true;
  const r = parseInt(hex.slice(0, 2), 16) || 28;
  const g = parseInt(hex.slice(2, 4), 16) || 33;
  const b = parseInt(hex.slice(4, 6), 16) || 43;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.52;
}

export function palette(t) {
  const dark = isDarkSurface(t);
  return {
    dark,
    bg:      t?.background || (dark ? "#1c212b" : "#f7f6f2"),
    fg:      t?.foreground || (dark ? "#c7ccd6" : "#3f4652"),
    canvas:  t?.canvas     || (dark ? "#171b24" : "#edece6"),
    surface: t?.surface    || (dark ? "#1c212b" : "#f7f6f2"),
    chrome:  t?.chrome     || (dark ? "#212733" : "#e3e1d8"),
    border:  t?.border     || (dark ? "#2e3747" : "#cbc7ba"),
    sel:     t?.selection  || (dark ? "#2d384d" : "#d8e1ea"),
    accent:  t?.accent     || (dark ? "#d4a66a" : "#b07a30"),
    muted:   t?.muted      || (dark ? "#788396" : "#757e8c"),
    // Low-saturation Ayu Calm semantic tokens matching demo.html
    amber:   dark ? "#d4a66a" : "#b07a30",
    blue:    dark ? "#73a7c4" : "#3f7699",
    cyan:    dark ? "#75b5aa" : "#3e8278",
    green:   dark ? "#8eb379" : "#5c8547",
    purple:  dark ? "#a88ec2" : "#765e94",
    red:     dark ? "#cf7872" : "#b85852"
  };
}

export function stripMachinePrefix(id, machine) {
  const s = String(id || "");
  if (machine && s.startsWith(`${machine}/`)) {
    return s.slice(machine.length + 1);
  }
  return s;
}

export function getSpacePanes(space, panesList = []) {
  if (!space) return [];
  const tabIds = new Set((space.tabs || []).map((t) => t?.id).filter(Boolean));
  return panesList.filter((p) => p && tabIds.has(p.tab));
}

export function getSpaceTerminals(space, terminalsList = [], spacePanes = []) {
  if (!space) return [];
  const machine = space.machine || null;
  const bareSpaceId = stripMachinePrefix(space.id, machine);
  const paneTerms = new Set(spacePanes.map((p) => p?.terminal).filter(Boolean));
  const matched = new Set();

  for (const term of terminalsList) {
    if (!term?.address) continue;
    const termMachine = term.address.includes("/") ? term.address.split("/")[0] : null;
    if (termMachine !== machine) continue;
    if (paneTerms.has(term.address) || term.labels?.["herdr.space"] === bareSpaceId) {
      matched.add(term.address);
    }
  }

  // Include sub-agents whose parent belongs to this space
  let added = true;
  while (added) {
    added = false;
    for (const term of terminalsList) {
      if (!term?.address || matched.has(term.address)) continue;
      if (term.parent && matched.has(term.parent)) {
        matched.add(term.address);
        added = true;
      }
    }
  }

  return terminalsList.filter((t) => t?.address && matched.has(t.address));
}

export function getCrewTaskId(term) {
  if (!term || (term.state && term.state !== "live")) return "";
  const raw = String(term.labels?.["firstmate.task"] || term.labels?.["fm.task"] || "")
    .trim()
    .replace(/^fm-/i, "");
  if (!raw || raw.includes("/") || raw.includes("\\") || raw.includes("..")) return "";
  return raw;
}

export function buildTaskDataDirScript() {
  return [
    'for d in "$1/data/$2" "$1/data/tasks/$2" "$1/data" "$1"; do',
    '  if [ -d "$d" ]; then printf "%s" "$d"; exit 0; fi',
    "done",
    'printf "%s" "$1"'
  ].join("\n");
}

export function formatDisplayRoot(root, fmHome = "") {
  const normRoot = String(root || "").replace(/\/+$/, "");
  if (!normRoot) return "";
  const normHome = String(fmHome || "").replace(/\/+$/, "");
  if (normHome && normRoot.startsWith(`${normHome}/`)) {
    return normRoot.slice(normHome.length + 1);
  }
  const parts = normRoot.split("/").filter(Boolean);
  if (parts.length <= 2) return normRoot;
  return parts.slice(-2).join("/");
}

// Identify whether a Herdr space belongs to Firstmate (local or remote SSH)
export function isFirstmateSpace(space, spaceTerms = [], spacePanes = [], probedMachines = {}, commonSpaceIds = null) {
  if (!space) return false;
  if (commonSpaceIds) {
    const isMarkedCommon = Array.isArray(commonSpaceIds)
      ? commonSpaceIds.includes(space.id)
      : typeof commonSpaceIds.has === "function" && commonSpaceIds.has(space.id);
    if (isMarkedCommon) return false;
  }

  for (const term of spaceTerms) {
    const labels = term?.labels || {};
    if (labels["firstmate.task"] || labels["firstmate.home"] || labels["fm.task"] || labels["fm.role"]) {
      return true;
    }
    const hSpace = String(labels["herdr.space"] || "");
    if (/^(fm[-_]|2ndmate[-_])/i.test(hSpace)) return true;
    const title = cleanTitle(term?.title || term?.name || "");
    const cwd = String(term?.cwd || "");
    if (/^(?:π\s*[-–—]\s*)?(?:firstmate|secondmate)$/i.test(title) && !/firstmate-herdr-pixel-pack/i.test(cwd)) {
      return true;
    }
  }

  if (space.named === false) return false;

  const name = String(space.name || "").trim();
  if (/^(fm[-_]|2ndmate[-_]|firstmate(\s|$|[·:]))/i.test(name)) return true;

  const mKey = space.machine || "local";
  const probedHome = probedMachines?.[mKey]?.fmHome || "";
  const normalize = (p) => String(p || "").replace(/\/+$/, "");
  const normHome = normalize(probedHome);

  if (normHome) {
    const liveCwds = [
      ...spacePanes.map((p) => normalize(p?.cwd)),
      ...spaceTerms.map((t) => normalize(t?.cwd))
    ].filter(Boolean);
    if (liveCwds.length > 0) {
      if (liveCwds.some((c) => c === normHome)) return true;
    } else if (normalize(space.folder) === normHome) {
      return true;
    }
  }

  return false;
}

// Resolve active space, SSH host, working directory, git branch, and Firstmate classification
export function getActiveSpaceContext(spacesList = [], panesList = [], terminalsList = [], probedMachines = {}, options = {}) {
  const focusedState = options?.focused || null;
  const commonSpaceIds = options?.commonSpaceIds || null;
  const focusedPaneGlobal = panesList.find((p) => p?.focused) || null;
  const activeSpace =
    spacesList.find((s) => s?.active) ||
    (focusedPaneGlobal && spacesList.find((s) => (s.tabs || []).some((t) => t.id === focusedPaneGlobal.tab))) ||
    spacesList[0] ||
    null;

  const activeTab = (activeSpace?.tabs || []).find((t) => t?.active) || null;
  const spacePanes = getSpacePanes(activeSpace, panesList);
  const activeTabPanes = activeTab ? spacePanes.filter((p) => p.tab === activeTab.id) : [];
  const focusedPane =
    (focusedState?.pane && spacePanes.find((p) => p.pane === focusedState.pane)) ||
    activeTabPanes.find((p) => p?.focused) ||
    spacePanes.find((p) => p?.focused) ||
    activeTabPanes[0] ||
    focusedPaneGlobal ||
    spacePanes[0] ||
    null;
  const spaceTerms = getSpaceTerminals(activeSpace, terminalsList, spacePanes);
  const activeTermAddr =
    (focusedState?.terminal && (focusedState.space === activeSpace?.id || focusedState.pane === null)
      ? focusedState.terminal
      : null) ||
    focusedPane?.terminal ||
    null;
  const activeTerminal = activeTermAddr
    ? terminalsList.find((t) => t?.address === activeTermAddr) || null
    : null;
  const crewTaskId = getCrewTaskId(activeTerminal);
  const isCrewSession = Boolean(crewTaskId);
  const cwd = focusedPane?.cwd || spacePanes.find((p) => p?.cwd)?.cwd || activeSpace?.folder || "~";
  const branch = focusedPane?.branch || spacePanes.find((p) => p?.branch)?.branch || activeSpace?.branch || "";
  const machine = activeSpace?.machine || undefined;
  const isFirstmate = isCrewSession || isFirstmateSpace(activeSpace, spaceTerms, spacePanes, probedMachines, commonSpaceIds);

  return {
    space: activeSpace,
    activeTab,
    machine,
    cwd,
    branch,
    focusedPane,
    activeTerminal,
    crewTaskId,
    isCrewSession,
    spaceTerms,
    spacePanes,
    isFirstmate
  };
}

export function buildFmProbeScript(candidateCwds = []) {
  const safeCandidates = candidateCwds
    .filter((path) => typeof path === "string" && path.startsWith("/"))
    .map((path) => "'" + path.replace(/'/g, "'\\''") + "'")
    .join(" ");

  return [
    'FM=""',
    'case "${FM_HOME:-}" in "~/"*) FM_HOME="$HOME/${FM_HOME#??}";; esac',
    `for d in "\${FM_HOME:-}" "$HOME/.firstmate" ${safeCandidates} "$HOME/Projects/repo/firstmate" "$HOME/firstmate"; do`,
    '  [ -n "$d" ] || continue',
    '  case "$d" in /*) ;; *) d="$PWD/$d";; esac',
    '  if [ -f "$d/data/backlog.md" ] || [ -d "$d/data" ]; then FM="$d"; break; fi',
    "done",
    'if [ -n "$FM" ]; then',
    '  printf "FM_HOME=%s\\n" "$FM"',
    '  POSTURE="attended"',
    '  if [ -f "$FM/state/.afk-contract" ] || [ -f "$FM/state/.afk" ]; then',
    '    if grep -qiE "^(mode=)?quiet\\b" "$FM/state/.afk-contract" "$FM/state/.afk" 2>/dev/null; then',
    '      POSTURE="quiet"',
    "    else",
    '      POSTURE="afk"',
    "    fi",
    '  elif [ -f "$FM/state/mode" ]; then',
    '    m=$(tr -d "[:space:]" < "$FM/state/mode" 2>/dev/null | tr "[:upper:]" "[:lower:]")',
    '    case "$m" in attended|quiet|afk) POSTURE="$m" ;; esac',
    "  fi",
    '  printf "POSTURE=%s\\n" "$POSTURE"',
    "fi"
  ].join("\n");
}

export function parseFmProbeOutput(stdout = "") {
  let fmHome = "";
  let posture = "attended";
  for (const line of String(stdout || "").split("\n")) {
    if (line.startsWith("FM_HOME=")) fmHome = line.slice(8).trim();
    else if (line.startsWith("POSTURE=")) {
      const p = line.slice(8).trim().toLowerCase();
      if (p === "attended" || p === "quiet" || p === "afk") posture = p;
    }
  }
  return { fmHome, posture, hasFirstmate: Boolean(fmHome) };
}

export function cleanTitle(s) {
  return String(s ?? "")
    .replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "")
    .trim();
}

export function formatAgentLabel(ag, term) {
  if (ag?.pane_name) return String(ag.pane_name);
  const fmTask = term?.labels?.["firstmate.task"];
  if (fmTask) return String(fmTask).replace(/^fm-/, "");
  if (term?.name) return String(term.name);
  const tabName = String(ag?.tab_name || "").trim();
  if (tabName && !/^\d+$/.test(tabName)) return tabName;
  const live = cleanTitle(ag?.title);
  if (live && live !== ag?.address) return live;
  return ag?.program?.name || ag?.app || ag?.address || "agent";
}

export function isCaptainAgent(ag, term, fmHome = "") {
  if (!ag) return false;
  if (term?.labels?.["firstmate.task"] || term?.parent) return false;
  const normalize = (p) => String(p || "").replace(/\/+$/, "");
  if (fmHome && normalize(term?.cwd) === normalize(fmHome)) return true;
  if (String(ag?.tab_name || "").trim().toLowerCase() === "firstmate") return true;
  const title = cleanTitle(ag?.title || "");
  return /^(?:π\s*[-–—]\s*)?(?:firstmate|secondmate)$/i.test(title);
}

export function parseBacklogMarkdown(md = "") {
  const inFlight = [];
  const backlog = [];
  const holds = [];
  const done = [];
  let section = "queued";

  for (const rawLine of String(md || "").split("\n")) {
    const hm = rawLine.match(/^#{1,3}\s+(.+)/);
    if (hm) {
      const h = hm[1].trim().toLowerCase();
      if (h.includes("in flight") || h.includes("in-flight")) section = "in_flight";
      else if (h.includes("hold")) section = "hold";
      else if (h.includes("done")) section = "done";
      else section = "queued";
      continue;
    }

    const checkbox = rawLine.match(/^\s*-\s*\[([ xX])\]\s+(.+)$/);
    if (!checkbox) continue;
    const checked = checkbox[1].toLowerCase() === "x";
    let body = checkbox[2].trim();

    const hasInlineHold = /\(hold:\s*fm-hold-v1:[^)]+\)/i.test(body) || /^\[hold\]/i.test(body);
    const repoMatch = body.match(/\(repo:\s*([^)]+)\)/i);
    const kindMatch = body.match(/\(kind:\s*([^)]+)\)/i);

    body = body
      .replace(/\(hold:\s*fm-hold-v1:[^)]+\)/gi, "")
      .replace(/\(hold-kind:\s*[^)]+\)/gi, "")
      .replace(/\(repo:\s*[^)]+\)/gi, "")
      .replace(/\(kind:\s*[^)]+\)/gi, "")
      .replace(/\(since\s+[^)]+\)/gi, "")
      .replace(/\bblocked-by:\s*\S+/gi, "")
      .replace(/^\[hold\]\s*/i, "")
      .replace(/\s{2,}/g, " ")
      .trim();

    const entry = {
      title: body,
      repo: repoMatch ? repoMatch[1].trim() : "",
      kind: kindMatch ? kindMatch[1].trim() : "",
      isHold: hasInlineHold || section === "hold"
    };

    if (checked || section === "done") {
      done.push(entry);
    } else if (section === "in_flight") {
      inFlight.push(entry);
    } else if (entry.isHold) {
      holds.push(entry);
    } else {
      backlog.push(entry);
    }
  }

  return { inFlight, backlog, holds, done };
}

export function openInNvim({ path = ".", line = 1, ctx, space, run }) {
  const argv = line > 1 ? ["nvim", `+${line}`, path] : ["nvim", path];
  if (space && (!ctx?.space || space.id !== ctx.space.id)) {
    run("tab.new", {
      space: space.id,
      folder: space.folder || undefined,
      argv
    });
    return;
  }
  if (ctx?.focusedPane?.pane) {
    run("pane.split", {
      pane: ctx.focusedPane.pane,
      direction: "right",
      argv
    });
  } else {
    run("tab.new", {
      space: space?.id || ctx?.space?.id || undefined,
      folder: space?.folder || ctx?.cwd || undefined,
      argv
    });
  }
}

export function buildFileTree(files = []) {
  const root = { dirs: new Map(), files: [] };

  for (const f of files) {
    const cleanRel = String(f?.rel || f?.fullPath || "").replace(/^\/+/, "");
    const parts = cleanRel.split("/").filter(Boolean);
    if (parts.length === 0) continue;

    let cursor = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (!cursor.dirs.has(seg)) {
        cursor.dirs.set(seg, {
          name: seg,
          path: parts.slice(0, i + 1).join("/"),
          depth: i,
          dirs: new Map(),
          files: []
        });
      }
      cursor = cursor.dirs.get(seg);
    }

    cursor.files.push({
      type: "file",
      name: parts[parts.length - 1],
      path: cleanRel,
      fullPath: f.fullPath,
      kind: f.kind || "tasks",
      line: f.line || 1,
      snippet: f.snippet || "",
      depth: parts.length - 1
    });
  }

  function finalize(node) {
    const dirList = [...node.dirs.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => {
        const children = finalize(d);
        const fileCount = children.reduce(
          (sum, ch) => sum + (ch.type === "dir" ? ch.fileCount : 1),
          0
        );
        return {
          type: "dir",
          name: d.name,
          path: d.path,
          depth: d.depth,
          fileCount,
          children
        };
      });
    const fileList = node.files.sort((a, b) => a.name.localeCompare(b.name));
    return [...dirList, ...fileList];
  }

  return finalize(root);
}

export function flattenFileTree(nodes = [], collapsedDirs = {}, forceExpand = false) {
  const out = [];
  for (const node of nodes) {
    out.push(node);
    if (node.type === "dir" && (forceExpand || !collapsedDirs[node.path])) {
      out.push(...flattenFileTree(node.children, collapsedDirs, forceExpand));
    }
  }
  return out;
}

export function parseGitChanges(stdout, root) {
  const changes = [];
  const fields = stdout.split("\0");
  for (let index = 0; index < fields.length && fields[index]; index++) {
    const status = fields[index].slice(0, 2);
    const path = fields[index].slice(3);
    const renamed = /[RC]/.test(status);
    const previous = renamed ? fields[++index] : "";
    changes.push({
      label: previous ? `${status} ${previous} → ${path}` : `${status} ${path}`,
      editPath: root && !status.includes("D") && /\.md$/i.test(path)
        ? `${root.replace(/\/$/, "")}/${path}`
        : ""
    });
  }
  return changes;
}
