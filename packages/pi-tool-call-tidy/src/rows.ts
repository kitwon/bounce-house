// Compact tool-row decisions. No Pi imports: the extension paints, this module chooses.

export const BUILTIN_TOOLS = ["read", "bash", "grep", "find", "ls", "edit", "write"] as const;

export type RowKind = "builtin" | "block";

export type ToolArgs = Record<string, unknown> | null | undefined;

export type RowContext = {
  isPartial?: boolean;
  isError?: boolean;
  executionStarted?: boolean;
  durationMs?: number;
  breathTick?: number;
};

export type IconState = "pending" | "success" | "error" | "neutral";

export type RowResult =
  | {
      details?: {
        exitCode?: number | null;
        diff?: string;
      };
    }
  | null
  | undefined;

export type RendererLike = {
  renderShell?: "default" | "self";
  renderCall?: unknown;
  renderResult?: unknown;
};

export type DetailPlan = "hidden" | "result" | "block";

export type HoverRow = {
  hovered: boolean;
  setHover(value: boolean): void;
  clearHover(): void;
};

export type HoverPointerResult = { handled: true; render: boolean } | undefined;

export type Paint =
  | {
      op: "fg";
      token: "text" | "toolTitle" | "muted" | "dim" | "success" | "error" | "accent";
    }
  | { op: "default" }
  | { op: "default-dim" };

export type TokenProbe = {
  appearance: "light" | "dark";
  /** Opening SGR from the theme, when that token exists. Faint tokens include ESC [2m. */
  text?: string;
  toolTitle?: string;
  muted?: string;
  dim?: string;
  success?: string;
  error?: string;
  accent?: string;
};

export type ExpandedBg = "toolPendingBg" | "toolSuccessBg" | "toolErrorBg";

const BUILTIN = new Set<string>(BUILTIN_TOOLS);

/** Same glyph every breath frame so the row does not jump. Colour carries the pulse. */
export const PENDING_GLYPH = "●";
export const BREATH_MS = 520;

export function rowKind(toolName: string): RowKind | undefined {
  if (BUILTIN.has(toolName)) return "builtin";
  if (toolName === "codemode" || toolName.startsWith("mcp__")) return "block";
  return undefined;
}

/**
 * Wrap only allowlisted rows that already have a body renderer and are not a self shell.
 * The wrapper's own shell is "self": Pi's default shell paints tool*Bg on every line, so a
 * collapsed row cannot sit on the terminal background any other way.
 */
export function resolveWrap<T extends RendererLike>(
  toolName: string,
  next: () => T | undefined,
): T | { wrap: true; kind: RowKind; renderShell: "self"; base: T } | undefined {
  const kind = rowKind(toolName);
  if (!kind) return next();
  const base = next();
  if (!base?.renderResult || base.renderShell === "self") return base;
  return { wrap: true, kind, renderShell: "self", base };
}

/** Collapsed rows stay one line. Errors stay visible. Block tools open the stock call and result. */
export function detailPlan(
  kind: RowKind,
  flags: { expanded: boolean; isError: boolean },
): DetailPlan {
  if (!flags.expanded && !flags.isError) return "hidden";
  if (kind === "block" && flags.expanded) return "block";
  return "result";
}

export function iconState(ctx?: RowContext): IconState {
  if (ctx?.isError) return "error";
  if (ctx?.isPartial) return "pending";
  if (
    ctx?.isPartial === false ||
    ctx?.executionStarted === true ||
    typeof ctx?.durationMs === "number"
  )
    return "success";
  return "neutral";
}

export function iconGlyph(state: IconState): string {
  if (state === "pending") return PENDING_GLYPH;
  if (state === "success") return "✓";
  if (state === "error") return "✗";
  return "·";
}

export function shouldBreath(state: IconState): boolean {
  return state === "pending";
}

/** No panel behind a collapsed row. Expanded body keeps the theme's tool panel token. */
export function rowBackground(state: IconState, expanded: boolean): ExpandedBg | undefined {
  if (!expanded) return undefined;
  if (state === "error") return "toolErrorBg";
  if (state === "success") return "toolSuccessBg";
  return "toolPendingBg";
}

function isSecondary(seq: string | undefined, title: string | undefined): boolean {
  if (!seq) return false;
  if (seq.includes("\u001b[2m")) return true;
  // Bare terminal default foreground is not a deeper colour.
  if (seq === "\u001b[39m") return false;
  if (title !== undefined && seq === title) return false;
  return true;
}

/** Not faint. ESC [39m (terminal default) is a primary; SGR 2 is the grey step. */
function isPrimary(seq: string | undefined): boolean {
  return !!seq && !seq.includes("\u001b[2m");
}

/** Bold title. `text` is the body foreground. `toolTitle` only when `text` is missing or faint. */
export function titlePaint(theme: TokenProbe): Paint {
  if (theme.appearance !== "light" && theme.appearance !== "dark") return { op: "default" };
  if (isPrimary(theme.text)) return { op: "fg", token: "text" };
  if (isPrimary(theme.toolTitle)) return { op: "fg", token: "toolTitle" };
  return { op: "default" };
}

/**
 * Arguments and the short result, not bold. Same primary as the title.
 * `muted` is the grey step below that primary, so it is only the fallback when no primary exists.
 * `appearance` is required so a caller cannot apply one theme's sequences to the other.
 */
export function inlinePaint(theme: TokenProbe): Paint {
  if (theme.appearance !== "light" && theme.appearance !== "dark") return { op: "default-dim" };
  const title = titlePaint(theme);
  if (title.op === "fg") return { op: "fg", token: title.token };
  if (isSecondary(theme.muted, theme.toolTitle)) return { op: "fg", token: "muted" };
  if (isSecondary(theme.dim, theme.toolTitle)) return { op: "fg", token: "dim" };
  return { op: "default-dim" };
}

/** Success green, error red, neutral quiet. Pending alternates accent and a fainter token. */
export function iconPaint(state: IconState, tick: number, theme: TokenProbe): Paint {
  if (theme.appearance !== "light" && theme.appearance !== "dark") return { op: "default-dim" };
  if (state === "error") return theme.error ? { op: "fg", token: "error" } : { op: "default-dim" };
  if (state === "success")
    return theme.success ? { op: "fg", token: "success" } : { op: "default-dim" };
  if (state === "neutral") {
    if (isSecondary(theme.dim, theme.toolTitle)) return { op: "fg", token: "dim" };
    if (isSecondary(theme.muted, theme.toolTitle)) return { op: "fg", token: "muted" };
    return { op: "default-dim" };
  }
  if (tick % 2 === 0) return theme.accent ? { op: "fg", token: "accent" } : { op: "default-dim" };
  if (isSecondary(theme.dim, theme.accent)) return { op: "fg", token: "dim" };
  if (isSecondary(theme.muted, theme.accent)) return { op: "fg", token: "muted" };
  return { op: "default-dim" };
}

export function oneLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1))}…`;
}

export function pathOf(args: ToolArgs): string {
  if (typeof args?.file_path === "string") return args.file_path;
  if (typeof args?.path === "string") return args.path;
  return ".";
}

/** Same shape as Pi's formatReadLineRange, kept here so the header test does not load Pi. */
export function formatReadLineRange(offset: unknown, limit: unknown): string {
  if (offset == null && limit == null) return "";
  const start = offset == null ? 1 : parseLineNumber(offset);
  if (start === undefined) return "";
  if (limit == null) return `:${start}`;
  const count = parseLineNumber(limit);
  if (count === undefined) return "";
  const end = start + count - 1;
  return `:${start}${end ? `-${end}` : ""}`;
}

export function bashVerb(ctx?: RowContext): "Run" | "Ran" {
  if (ctx?.isError || typeof ctx?.durationMs === "number") return "Ran";
  return "Run";
}

export function mcpLabel(toolName: string): string {
  const rest = toolName.startsWith("mcp__") ? toolName.slice(5) : toolName;
  const cut = rest.indexOf("__");
  if (cut === -1) return rest || toolName;
  return `${rest.slice(0, cut)}/${rest.slice(cut + 2)}`;
}

export function diffStat(diff: unknown): string {
  if (typeof diff !== "string" || diff === "") return "";
  let added = 0;
  let removed = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) added += 1;
    else if (line.startsWith("-") && !line.startsWith("---")) removed += 1;
  }
  if (added === 0 && removed === 0) return "";
  return `+${added} −${removed}`;
}

export function formatDuration(ms: number): string {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = totalSeconds % 60;
  if (minutes < 60) return `${minutes}m ${remainder}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m ${remainder}s`;
}

export function rowMeta(toolName: string, result: RowResult, ctx?: RowContext): string {
  const bits: string[] = [];
  if (toolName === "bash" && typeof result?.details?.exitCode === "number")
    bits.push(`exit ${result.details.exitCode}`);
  if (toolName === "edit") {
    const stat = diffStat(result?.details?.diff);
    if (stat) bits.push(stat);
  }
  if (typeof ctx?.durationMs === "number") bits.push(formatDuration(ctx.durationMs));
  return bits.join(" · ");
}

export function headerModel(
  toolName: string,
  args: ToolArgs,
  ctx?: RowContext,
): { bullet: string; verb: string; detail: string } {
  const bullet = iconGlyph(iconState(ctx));
  if (toolName === "bash") {
    const command = oneLine(args?.command, 80);
    return { bullet, verb: bashVerb(ctx), detail: `$ ${command || "…"}` };
  }
  if (toolName === "read") {
    return {
      bullet,
      verb: "Read",
      detail: `${pathOf(args)}${formatReadLineRange(args?.offset, args?.limit)}`,
    };
  }
  if (toolName === "grep") {
    const where = pathOf(args);
    const pattern = oneLine(args?.pattern, 40) || "…";
    return { bullet, verb: "Grep", detail: `/${pattern}/${where === "." ? "" : ` in ${where}`}` };
  }
  if (toolName === "find") {
    const where = pathOf(args);
    const pattern = oneLine(args?.pattern, 60) || "…";
    return { bullet, verb: "Find", detail: where === "." ? pattern : `${pattern} in ${where}` };
  }
  if (toolName === "ls") return { bullet, verb: "Ls", detail: pathOf(args) };
  if (toolName === "edit") return { bullet, verb: "Edit", detail: pathOf(args) };
  if (toolName === "write") return { bullet, verb: "Write", detail: pathOf(args) };
  if (toolName === "codemode") return { bullet, verb: "Codemode", detail: oneLine(args?.code, 80) };
  if (rowKind(toolName) === "block")
    return { bullet, verb: mcpLabel(toolName), detail: argsPreview(args, 60) };
  return { bullet, verb: toolName, detail: "" };
}

export function plainHeader(
  toolName: string,
  args: ToolArgs,
  ctx?: RowContext,
  result?: RowResult,
): string {
  const model = headerModel(toolName, args, ctx);
  const core = [model.bullet, model.verb, model.detail].filter((part) => part !== "").join(" ");
  const meta = rowMeta(toolName, result, ctx);
  return meta ? `${core}  ${meta}` : core;
}

export function argsPreview(args: ToolArgs, max: number): string {
  if (!args || typeof args !== "object" || Array.isArray(args)) return "";
  const pairs = Object.entries(args)
    .map(
      ([key, value]) =>
        `${key}=${typeof value === "string" ? value : (JSON.stringify(value) ?? "")}`,
    )
    .join(" ");
  return oneLine(pairs, max);
}

type PointerEvent = {
  type?: string;
  button?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  screenX?: number;
  screenY?: number;
};

type Bounds = { x: number; y: number; w: number; h: number };

/**
 * Move underlines the row. Click is intentionally unhandled.
 * `note` clears that underline when a later pointer cell is outside the row.
 * Pi has no mouse-leave type; the extension feeds `note` from the SGR stream.
 */
export function createHoverBus(): {
  pointer(row: HoverRow, event: PointerEvent): HoverPointerResult;
  note(x: number, y: number): boolean;
} {
  let active: HoverRow | undefined;
  let bounds: Bounds | undefined;
  const clear = (): boolean => {
    if (!active) return false;
    const row = active;
    active = undefined;
    bounds = undefined;
    row.clearHover();
    return true;
  };
  return {
    pointer(row, event) {
      if (event?.type !== "move") return undefined;
      if (outsideLocal(event)) {
        if (active !== row) return { handled: true, render: false };
        clear();
        return { handled: true, render: true };
      }
      const next = boundsFrom(event);
      if (active === row && row.hovered) {
        if (next) bounds = next;
        return { handled: true, render: false };
      }
      if (active && active !== row) active.clearHover();
      row.setHover(true);
      active = row;
      bounds = next;
      return { handled: true, render: true };
    },
    note(x, y) {
      if (!active || !bounds) return false;
      if (x >= bounds.x && x < bounds.x + bounds.w && y >= bounds.y && y < bounds.y + bounds.h)
        return false;
      return clear();
    },
  };
}

const ESC = String.fromCharCode(0x1b);
const SGR_POINTER = new RegExp(`^${ESC}\\[<(\\d+);(\\d+);(\\d+)[Mm]$`);

/** SGR 1006 and the legacy X10 form. Wheel is not a pointer cell. 1-based cells, same as Pi. */
export function parseTerminalPointer(data: string): { x: number; y: number } | undefined {
  const sgr = SGR_POINTER.exec(data);
  if (sgr) {
    const button = Number(sgr[1]);
    if ((button & 64) !== 0) return undefined;
    return { x: Number(sgr[2]) - 1, y: Number(sgr[3]) - 1 };
  }
  if (data.length === 6 && data.startsWith(`${ESC}[M`)) {
    const button = data.charCodeAt(3) - 32;
    if ((button & 64) !== 0) return undefined;
    return { x: data.charCodeAt(4) - 33, y: data.charCodeAt(5) - 33 };
  }
  return undefined;
}

/** Put `listener` first so it sees bytes the viewport listener would otherwise consume. */
export function hoistListener<T>(listeners: Set<T>, listener: T): void {
  if (!listeners.has(listener)) return;
  if (listeners.values().next().value === listener) return;
  const rest = [...listeners].filter((item) => item !== listener);
  listeners.clear();
  listeners.add(listener);
  for (const item of rest) listeners.add(item);
}

function outsideLocal(event: PointerEvent): boolean {
  if (
    typeof event.x !== "number" ||
    typeof event.y !== "number" ||
    typeof event.width !== "number" ||
    typeof event.height !== "number"
  )
    return false;
  return event.x < 0 || event.y < 0 || event.x >= event.width || event.y >= event.height;
}

function boundsFrom(event: PointerEvent): Bounds | undefined {
  if (
    typeof event.screenX !== "number" ||
    typeof event.screenY !== "number" ||
    typeof event.x !== "number" ||
    typeof event.y !== "number" ||
    typeof event.width !== "number" ||
    typeof event.height !== "number"
  )
    return undefined;
  return {
    x: event.screenX - event.x,
    y: event.screenY - event.y,
    w: event.width,
    h: event.height,
  };
}

function parseLineNumber(value: unknown): number | undefined {
  if (typeof value === "string" && value.trim() !== "") value = Number(value);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
