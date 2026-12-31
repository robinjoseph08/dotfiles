// Tmux-style prefix for Herdr, using the herdr TUI's default bindings with a
// backtick as the prefix (matching ~/.dotfiles/herdr.toml). Adapted from
// herdrdev/herdr-layout-examples/tmux-prefix.
//
// keys.json opens this mod on the prefix key; the mod reads the next key.
// Prefix twice types a literal backtick. Esc cancels. r enters resize mode.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { closeOverlay, focused, hc, nextCommand, openOverlay, panes, props, run, theme } from "herdr";

const PREFIX_LABEL = "`";
// What `hc keys` sends to the terminal for prefix-prefix.
const PREFIX_KEY = "`";
const RESIZE_PX = 40;
// The prefix works at once; the cheat sheet only shows if you pause this long.
const HINT_DELAY_MS = 500;

const dir = (direction) => ({ direction });

// Cycle focus through the panes of the focused tab, like the TUI's prefix+tab.
function cyclePane(step) {
  const f = focused();
  if (!f) return;
  const list = panes().filter((p) => p.tab === f.tab);
  if (list.length < 2) return;
  const i = list.findIndex((p) => p.pane === f.pane);
  const next = list[(i + step + list.length) % list.length];
  run("pane.focus", { pane: next.pane });
}

function newWorktree() {
  const f = focused();
  if (!f?.space) return;
  openOverlay({
    mod: "worktree",
    kind: "dialog",
    width: 460,
    height: 280,
    props: { space: f.space, folder: f.cwd ?? panes().find((p) => p.focused)?.cwd, action: "new" },
  });
}

// key -> action. An action is [command, args], a function, or "resize".
const BINDINGS = {
  "%": ["pane.split", dir("right")],
  '"': ["pane.split", dir("down")],
  h: ["pane.go", dir("left")],
  j: ["pane.go", dir("down")],
  k: ["pane.go", dir("up")],
  l: ["pane.go", dir("right")],
  left: ["pane.go", dir("left")],
  down: ["pane.go", dir("down")],
  up: ["pane.go", dir("up")],
  right: ["pane.go", dir("right")],
  H: ["pane.swap", dir("left")],
  J: ["pane.swap", dir("down")],
  K: ["pane.swap", dir("up")],
  L: ["pane.swap", dir("right")],
  tab: () => cyclePane(1),
  "shift-tab": () => cyclePane(-1),
  z: ["pane.zoom"],
  r: "resize",
  x: ["pane.close"],
  P: ["pane.rename"],
  c: ["tab.new"],
  n: ["tab.next"],
  p: ["tab.prev"],
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [String(i + 1), ["tab.select", { index: i + 1 }]])),
  T: ["tab.rename"],
  X: ["tab.close"],
  w: ["mod.open", { name: "picker" }],
  g: ["mod.open", { name: "picker" }],
  N: ["space.new"],
  G: newWorktree,
  W: ["space.rename"],
  D: ["space.close"],
  b: ["layout.toggle", { id: "sidebar" }],
  s: ["app.settings"],
  q: ["app.hide"],
};

// What the hint shows: two columns of [heading, [keys, label]...].
const CHEATSHEET = [
  [
    ["Panes", [
      ["%  \"", "Split right / down"],
      ["h j k l", "Focus (or arrows)"],
      ["H J K L", "Swap"],
      ["tab  ⇧tab", "Next / previous pane"],
      ["z", "Zoom"],
      ["r", "Resize mode"],
      ["x", "Close pane"],
      ["P", "Rename pane"],
    ]],
    ["App", [
      ["b", "Toggle sidebar"],
      ["s", "Settings"],
      ["q", "Hide app"],
      [`${PREFIX_LABEL}`, `Type a ${PREFIX_LABEL}`],
    ]],
  ],
  [
    ["Tabs", [
      ["c", "New tab"],
      ["n  p", "Next / previous"],
      ["1–9", "Go to tab"],
      ["T", "Rename tab"],
      ["X", "Close tab"],
    ]],
    ["Spaces", [
      ["w  g", "Picker"],
      ["N", "New space"],
      ["G", "New worktree"],
      ["W", "Rename space"],
      ["D", "Close space"],
    ]],
  ],
];

const RESIZE = { h: "left", j: "down", k: "up", l: "right", left: "left", down: "down", up: "up", right: "right" };

// Normalize a key event to the strings used in BINDINGS.
function keyName(e) {
  const m = e.modifiers;
  if (m.control || m.alt || m.platform) return null;
  if (e.key === "tab") return m.shift ? "shift-tab" : "tab";
  if (["left", "right", "up", "down", "escape", "enter"].includes(e.key)) return e.key;
  // key_char tells % from 5 and J from j.
  return e.key_char ?? (m.shift && e.key.length === 1 ? e.key.toUpperCase() : e.key);
}

export default class Prefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.mode = "prefix";
    this.shown = false;
    cx.timer.after(HINT_DELAY_MS, (cx) => {
      this.shown = true;
      cx.notify();
    });
    // keys.json routes the prefix key here while the popup has focus.
    cx.spawn(async (cx) => {
      for (;;) {
        await nextCommand();
        this.sendPrefix(cx);
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  sendPrefix(cx) {
    const terminal = focused()?.terminal;
    if (!terminal) return this.dismiss();
    // hc starts its subprocess at the call, before closing cancels this view's tasks.
    const pending = hc(["keys", terminal, PREFIX_KEY]);
    cx.spawn(async () => {
      const result = await pending;
      if (result.code !== 0) console.log(`prefix: ${result.stderr}`);
    });
    this.dismiss();
  }

  key(e, cx) {
    cx.stop_propagation();
    const key = keyName(e);
    if (key === "escape") return this.dismiss();

    if (this.mode === "resize") {
      const direction = RESIZE[key];
      if (!direction) return this.dismiss();
      run("pane.resize", { direction, px: RESIZE_PX });
      return;
    }

    if (key === PREFIX_LABEL) return this.sendPrefix(cx);
    const action = BINDINGS[key];
    if (!action) return this.dismiss();
    if (action === "resize") {
      this.mode = "resize";
      cx.notify();
      return;
    }
    this.dismiss();
    if (typeof action === "function") action();
    else run(action[0], action[1] ?? {});
  }

  row(t, key, label) {
    return h_flex().h(20).flex_none().items_center().gap(10)
      .child(div().w(64).flex_none().text_color(t.accent).child(key))
      .child(div().flex_1().truncate().child(label));
  }

  group(t, [heading, rows]) {
    return v_flex().gap(0)
      .child(div().h(20).text_color(t.muted).font_semibold().child(heading))
      .children(rows.map(([key, label]) => this.row(t, key, label)));
  }

  render() {
    const t = theme();
    const resize = this.mode === "resize";
    // The popup has no frame of its own (mod.json), so until the hint shows
    // this draws nothing while still holding the keyboard.
    const root = v_flex().id("prefix").size_full().items_start().track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx));
    if (!this.shown && !resize) return root;

    const heading = resize ? "Resize mode" : "Prefix";
    const hint = resize ? `h j k l or arrows · ${RESIZE_PX}px · any other key exits` : "waiting for a key · Esc cancels";
    const body = resize
      ? v_flex().child(this.row(t, "h j k l", "Move the border left / down / up / right"))
      : h_flex().items_start().gap(24).children(CHEATSHEET.map((col) =>
          v_flex().flex_1().gap(12).children(col.map((g) => this.group(t, g)))));
    const panel = v_flex().w_full().p(14).gap(10).rounded(8).border(1).border_color(t.border).shadow_lg()
      .bg(t.popover).text_color(t.foreground).text_size(12)
      .child(h_flex().justify_between()
        .child(div().font_semibold().child(heading))
        .child(div().text_color(t.muted).child(hint)))
      .child(body);
    return root.child(panel);
  }
}
