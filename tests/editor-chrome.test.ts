import assert from "node:assert/strict";
import test from "node:test";
import { CURSOR_MARKER, visibleWidth } from "@earendil-works/pi-tui";
import { createEverforestEditorFactory } from "../extensions/everforest-tui.ts";

type Ctx = Parameters<typeof createEverforestEditorFactory>[0];
type Factory = NonNullable<Parameters<typeof createEverforestEditorFactory>[1]>;
type FactoryArgs = Parameters<Factory>;

const WIDTH = 40;
const BORDER = "─".repeat(WIDTH);
const ESC = "\x1b";
const stripAnsi = (line: string) => line.replace(/\x1b\[[0-9;]*m/g, "");

function fakeContext(sessionName: string): Ctx {
	return {
		ui: { theme: { name: "everforest-tui-dark" } },
		sessionManager: { getSessionName: () => sessionName },
	} as unknown as Ctx;
}

/** Base editor that returns one cached, frozen frame, like Pi 1.6+ render-cache reuse. */
function cachedBaseFactory(frame: readonly string[]): { factory: Factory; renders: () => number } {
	let renders = 0;
	const factory = (() => ({
		render: () => {
			renders++;
			return frame;
		},
		invalidate() {},
		handleInput() {},
		getText: () => "",
		setText() {},
	})) as unknown as Factory;
	return { factory, renders: () => renders };
}

function renderChrome(frame: readonly string[], sessionName = "demo") {
	const base = cachedBaseFactory(frame);
	const editor = createEverforestEditorFactory(fakeContext(sessionName), base.factory)(
		...([undefined, undefined, undefined] as unknown as FactoryArgs),
	);
	return { editor, base };
}

test("does not mutate a frozen readonly frame returned by the base editor", () => {
	const frame = Object.freeze([BORDER, "hello", BORDER]);
	const { editor } = renderChrome(frame);

	const lines = editor.render(WIDTH);

	assert.deepEqual(frame, [BORDER, "hello", BORDER], "base frame must stay untouched");
	assert.notEqual(lines, frame, "chrome must return a new array");
	assert.equal(lines.length, 3);
	assert.equal(lines[1], "hello", "content lines pass through unchanged");
	assert.ok(lines[0].startsWith(`${ESC}[38;2;`), "top border glyphs are colorized");
	assert.ok(stripAnsi(lines[0]).endsWith(" demo "), "top border carries the session badge");
	assert.equal(visibleWidth(lines[0]), WIDTH, "badge keeps the top border at full width");
	assert.ok(lines[2].includes(`${ESC}[38;2;`), "bottom border is colorized");
	assert.equal(stripAnsi(lines[2]), BORDER, "bottom border keeps its glyphs");
});

test("renders the same output every time the base reuses its cached frame", () => {
	const frame = Object.freeze([BORDER, "hello", BORDER]);
	const { editor, base } = renderChrome(frame);

	const first = editor.render(WIDTH);
	const second = editor.render(WIDTH);

	assert.equal(base.renders(), 2);
	assert.deepEqual(second, first, "re-rendering a cached frame must not stack chrome");
});

test("handles single-line and empty frames without mutation", () => {
	const single = Object.freeze([BORDER]);
	const singleLines = renderChrome(single, "").editor.render(WIDTH);
	assert.deepEqual(single, [BORDER]);
	assert.equal(singleLines.length, 1);
	assert.equal(stripAnsi(singleLines[0]), BORDER);

	const empty = Object.freeze([] as string[]);
	assert.deepEqual(renderChrome(empty).editor.render(WIDTH), []);
});

test("sizes the session badge to wide terminals and marks truncation with an ellipsis", () => {
	const width = 150;
	const border = "─".repeat(width);
	const name = "implementer(pi-01) | [1st-pi-curate-extensions] 1st-pi-curate-extensions";
	const frame = Object.freeze([border, "hello", border]);

	const lines = renderChrome(frame, name).editor.render(width);
	const top = stripAnsi(lines[0]);

	assert.equal(visibleWidth(lines[0]), width, "badge keeps the top border at full width");
	assert.ok(top.endsWith(" implementer(pi-01) | [1st-pi-curate-extensions] 1st-pi-cura… "), top);
	assert.equal(top.includes("[0m"), false, "no reset leaks into the badge");
});

test("keeps Pi's cursor marker out of a wide session badge", () => {
	const width = 150;
	const border = "─".repeat(width);
	const name = `${"session-name-".repeat(3)}${CURSOR_MARKER}${"tail".repeat(10)}`;
	const frame = Object.freeze([border, "hello", border]);

	const lines = renderChrome(frame, name).editor.render(width);
	const top = stripAnsi(lines[0]);

	assert.equal(lines[0].includes("\x07"), false, "no raw BEL from a split APC marker");
	assert.equal(top.includes(ESC), false, "no stray ESC once SGR codes are removed");
	assert.equal(visibleWidth(lines[0]), width);
	assert.ok(top.endsWith(` ${"session-name-".repeat(3)}${"tail".repeat(5)}… `), top);
});
