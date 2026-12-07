import type { ExtensionAPI, Theme } from "@earendil-works/pi-coding-agent";
import { Box, Container, truncateToWidth, type Component } from "@earendil-works/pi-tui";
import {
  BREATH_MS,
  createHoverBus,
  detailPlan,
  headerModel,
  hoistListener,
  iconPaint,
  iconState,
  inlinePaint,
  parseTerminalPointer,
  resolveWrap,
  rowBackground,
  rowMeta,
  shouldBreath,
  titlePaint,
  type HoverRow,
  type IconState,
  type Paint,
  type RowContext,
  type RowResult,
  type TokenProbe,
  type ToolArgs,
} from "../src/rows.ts";

const hoverBus = createHoverBus();

type TidyState = {
  header?: RowHeader;
  meta?: string;
  metaSync?: boolean;
  hidden?: Container;
  body?: Component;
  block?: { box: Container; call?: Component; result?: Component };
};

type InputListener = (data: string) => { consume?: boolean; data?: string } | undefined;

type TuiLike = {
  addInputListener(listener: InputListener): () => void;
  requestRender(): void;
  inputListeners?: Set<InputListener>;
};

/** One-line header. Move underlines it; click falls through to Pi's row toggle. */
class RowHeader implements Component, HoverRow {
  hovered = false;
  breathTick = 0;
  private line = "";
  private theme: Theme | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;

  setHover(value: boolean): void {
    this.hovered = value;
  }

  clearHover(): void {
    this.hovered = false;
  }

  setLine(line: string, theme: Theme): void {
    this.line = line;
    this.theme = theme;
  }

  /** Pulse only while this call is pending. Settling clears the timer before the next paint. */
  setLive(pending: boolean, invalidate: () => void): void {
    if (pending) {
      if (this.timer) return;
      // shortcut: a row removed mid-call can tick until exit, stop when Pi gives tool renderers dispose
      this.timer = setInterval(() => {
        this.breathTick += 1;
        invalidate();
      }, BREATH_MS);
      return;
    }
    this.stopBreath();
    this.breathTick = 0;
  }

  render(width: number): string[] {
    const shown = this.hovered && this.theme ? this.theme.underline(this.line) : this.line;
    const flat = shown.replace(/[\r\n\t]/g, " ");
    return [truncateToWidth(flat, width, "…")];
  }

  handleMouse(event: {
    type?: string;
    button?: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    screenX?: number;
    screenY?: number;
  }) {
    return hoverBus.pointer(this, event);
  }

  invalidate(): void {}

  private stopBreath(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = undefined;
  }
}

function probe(theme: Theme): TokenProbe {
  const read = (token: Parameters<Theme["getFgAnsi"]>[0]): string | undefined => {
    try {
      return theme.getFgAnsi(token);
    } catch {
      return undefined;
    }
  };
  return {
    appearance: theme.appearance,
    text: read("text"),
    toolTitle: read("toolTitle"),
    muted: read("muted"),
    dim: read("dim"),
    success: read("success"),
    error: read("error"),
    accent: read("accent"),
  };
}

function applyPaint(theme: Theme, paint: Paint, text: string): string {
  if (!text) return "";
  if (paint.op === "default-dim") return `\u001b[2m${text}\u001b[22m`;
  if (paint.op === "default") return text;
  return theme.fg(paint.token, text);
}

function styledHeader(
  toolName: string,
  args: ToolArgs,
  theme: Theme,
  ctx: RowContext,
  meta: string | undefined,
): string {
  const model = headerModel(toolName, args, ctx);
  const state = iconState(ctx);
  const colors = probe(theme);
  const title = titlePaint(colors);
  const verb = theme.bold(model.verb);
  const bits = [
    applyPaint(theme, iconPaint(state, ctx.breathTick ?? 0, colors), model.bullet),
    title.op === "fg" ? theme.fg(title.token, verb) : verb,
  ];
  if (model.detail) bits.push(applyPaint(theme, inlinePaint(colors), model.detail));
  const core = bits.join(" ");
  return meta ? `${core}  ${applyPaint(theme, inlinePaint(colors), meta)}` : core;
}

function syncMeta(
  state: TidyState,
  toolName: string,
  result: RowResult,
  ctx: RowContext,
  invalidate: () => void,
): void {
  const next = rowMeta(toolName, result, ctx);
  if (state.meta === next) return;
  state.meta = next;
  // renderCall already ran this pass. Repaint after it returns so the header picks up exit/diff/duration.
  if (state.metaSync) return;
  state.metaSync = true;
  queueMicrotask(() => {
    state.metaSync = false;
    invalidate();
  });
}

function panel(child: Component, theme: Theme, state: IconState, pad: number): Component {
  const token = rowBackground(state, true);
  if (!token) return child;
  const box = new Box(pad, 0, (text) => theme.bg(token, text));
  box.addChild(child);
  return box;
}

let armedSet: Set<InputListener> | undefined;
let stopListen: (() => void) | undefined;
let pointerListener: InputListener | undefined;

/**
 * Pi's viewport listener is registered first and consumes SGR mouse
 * (`TuiAltScreen` constructor, `handleViewportInput`). Component handlers only
 * see the cell under the pointer, and `TuiMouseEventType` has no leave.
 * This listener is hoisted ahead of that consumer so a later cell can clear
 * the underline. It never consumes the byte.
 */
function watchPointer(tui: TuiLike): void {
  const set = tui.inputListeners;
  if (!set) return;
  if (armedSet !== set || !pointerListener) {
    stopListen?.();
    const listener: InputListener = (data) => {
      const point = parseTerminalPointer(data);
      if (point && hoverBus.note(point.x, point.y)) tui.requestRender();
      return undefined;
    };
    pointerListener = listener;
    stopListen = tui.addInputListener(listener);
    armedSet = set;
  }
  hoistListener(set, pointerListener);
}

export default function (pi: ExtensionAPI): void {
  pi.on("session_start", (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    // Zero-height watcher: its only job is to see the live TUI and re-arm after a mode switch.
    ctx.ui.setWidget(
      "pi-tool-call-tidy-pointer",
      (tui) => {
        const watch = () => watchPointer(tui as TuiLike);
        watch();
        return {
          render() {
            watch();
            return [];
          },
          invalidate() {},
        };
      },
      { placement: "belowEditor" },
    );
  });

  pi.on("session_shutdown", () => {
    stopListen?.();
    stopListen = undefined;
    pointerListener = undefined;
    armedSet = undefined;
  });

  pi.registerToolRenderer((toolName, next) => {
    const decision = resolveWrap(toolName, next);
    if (!decision || !("wrap" in decision)) return decision;

    const { base, kind } = decision;
    return {
      renderShell: "self",
      renderCall(args, theme, context) {
        const state = context.state as TidyState;
        const header = state.header ?? new RowHeader();
        state.header = header;
        const rowCtx: RowContext = { ...context, breathTick: header.breathTick };
        header.setLive(shouldBreath(iconState(rowCtx)), context.invalidate);
        header.setLine(
          styledHeader(
            toolName,
            args as ToolArgs,
            theme,
            { ...rowCtx, breathTick: header.breathTick },
            state.meta,
          ),
          theme,
        );
        return header;
      },
      renderResult(result, options, theme, context) {
        const state = context.state as TidyState;
        syncMeta(state, toolName, result, context, context.invalidate);
        const plan = detailPlan(kind, { expanded: options.expanded, isError: context.isError });
        if (plan === "hidden") {
          state.hidden ??= new Container();
          return state.hidden;
        }
        const stateIcon = iconState(context);
        if (plan === "block") {
          const slot = state.block ?? { box: new Container() };
          state.block = slot;
          slot.box.clear();
          if (base.renderCall) {
            slot.call = base.renderCall(context.args, theme, {
              ...context,
              lastComponent: slot.call,
            });
            slot.box.addChild(slot.call);
          }
          slot.result = base.renderResult!(result, options, theme, {
            ...context,
            lastComponent: slot.result,
          });
          if (slot.result) slot.box.addChild(slot.result);
          return panel(slot.box, theme, stateIcon, context.outputPad);
        }
        const body = base.renderResult!(result, options, theme, {
          ...context,
          lastComponent: state.body,
        });
        state.body = body;
        if (!body) return body;
        return options.expanded ? panel(body, theme, stateIcon, context.outputPad) : body;
      },
    };
  });
}
