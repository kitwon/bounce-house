// Pure state machine & motion parameters for Firstmate Inspector Drawer

export const DRAWER_WIDTH = 364;
export const HEADER_HEIGHT = 34;
export const SLIDE_OFFSET = 36;
export const OPEN_MS = 220;
export const CLOSE_MS = 180;
export const CLOSE_UNMOUNT_MS = 200;
export const DEFAULT_DRAWER_HEIGHT = 640;

export function clampDrawerHeight(mainHeight) {
  if (typeof mainHeight !== "number" || !Number.isFinite(mainHeight) || mainHeight <= 0) {
    return DEFAULT_DRAWER_HEIGHT;
  }
  return Math.max(320, Math.min(1200, Math.floor(mainHeight - 36)));
}

export function getDrawerMotion(phase) {
  if (phase === "opening") {
    return {
      mounted: true,
      width: 0,
      left: SLIDE_OFFSET,
      opacity: 0,
      duration: OPEN_MS,
      easing: "ease-out"
    };
  }
  if (phase === "open") {
    return {
      mounted: true,
      width: DRAWER_WIDTH,
      left: 0,
      opacity: 1,
      duration: OPEN_MS,
      easing: "ease-out"
    };
  }
  if (phase === "closing") {
    return {
      mounted: true,
      width: 0,
      left: SLIDE_OFFSET,
      opacity: 0,
      duration: CLOSE_MS,
      easing: "ease-in"
    };
  }
  return {
    mounted: false,
    width: 0,
    left: SLIDE_OFFSET,
    opacity: 0,
    duration: CLOSE_MS,
    easing: "ease-in"
  };
}

export function normalizeInspectorState(raw) {
  const tab = raw?.tab === "data" || raw?.tab === "changes" ? raw.tab : "bearings";
  return {
    open: raw?.open !== false,
    tab,
    syncSeq: Number(raw?.syncSeq || 0)
  };
}

export function reconcileDrawerPhase(phase, desiredOpen) {
  if (desiredOpen) {
    if (phase === "closed") {
      return { nextPhase: "opening", timerKind: "open" };
    }
    if (phase === "closing") {
      return { nextPhase: "open", timerKind: "none" };
    }
    return { nextPhase: phase, timerKind: "none" };
  }

  if (phase === "open") {
    return { nextPhase: "closing", timerKind: "close" };
  }
  if (phase === "opening") {
    return { nextPhase: "closed", timerKind: "none" };
  }
  return { nextPhase: phase, timerKind: "none" };
}

export function applyInspectorSharedCommand(rawState, cmd) {
  const cur = normalizeInspectorState(rawState);
  if (cmd === "inspector-toggle") {
    return { ...cur, open: !cur.open };
  }
  if (cmd === "inspector-close") {
    return { ...cur, open: false };
  }
  if (cmd === "inspector-bearings") {
    return { ...cur, open: true, tab: "bearings" };
  }
  if (cmd === "inspector-data") {
    return { ...cur, open: true, tab: "data" };
  }
  if (cmd === "inspector-changes") {
    return { ...cur, open: true, tab: "changes" };
  }
  if (cmd === "inspector-sync") {
    return { ...cur, syncSeq: cur.syncSeq + 1 };
  }
  return null;
}

export function reduceInspectorCommand(state, phase, cmd) {
  const cur = normalizeInspectorState(state);
  const isOpen = phase === "open" || phase === "opening";
  const isMounted = phase !== "closed";

  if (cmd === "toggle") {
    if (isOpen) {
      return { nextState: { ...cur, open: false }, nextPhase: "closing", syncBearings: false };
    }
    return { nextState: { ...cur, open: true }, nextPhase: "opening", syncBearings: false };
  }

  if (cmd === "close") {
    if (!isMounted) {
      return { nextState: { ...cur, open: false }, nextPhase: "closed", syncBearings: false };
    }
    return { nextState: { ...cur, open: false }, nextPhase: "closing", syncBearings: false };
  }

  if (cmd === "show-bearings" || cmd === "show-data" || cmd === "show-changes") {
    const tab = cmd === "show-data" ? "data" : cmd === "show-changes" ? "changes" : "bearings";
    const nextPhase = phase === "closed" || phase === "closing" ? "opening" : phase;
    return { nextState: { ...cur, open: true, tab }, nextPhase, syncBearings: false };
  }

  if (cmd === "sync-bearings") {
    return { nextState: cur, nextPhase: phase, syncBearings: true };
  }

  return { nextState: cur, nextPhase: phase, syncBearings: false };
}
