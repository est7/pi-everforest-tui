import assert from "node:assert/strict";
import test from "node:test";
import { CURSOR_MARKER, visibleWidth } from "@earendil-works/pi-tui";
import {
	SESSION_BADGE_MAX_NAME_WIDTH,
	sessionBadgeLabel,
	sessionBadgeMaxWidth,
} from "../extensions/everforest-tui/session-badge.ts";

const ESC = "\x1b";
const REX_NAME = "implementer(pi-01) | [1st-pi-curate-extensions] 1st-pi-curate-extensions";

function assertPlain(label: string): void {
	assert.equal(label.includes(ESC), false, `label leaks an escape: ${JSON.stringify(label)}`);
	assert.equal(label.includes("[0m"), false, `label leaks a reset: ${JSON.stringify(label)}`);
	assert.equal(/[\u0000-\u001f\u007f-\u009f]/.test(label), false, `label leaks a control: ${JSON.stringify(label)}`);
}

test("keeps a short session name unchanged", () => {
	assert.equal(sessionBadgeLabel("short", 24), "short");
});

test("keeps a name that exactly fits without an ellipsis", () => {
	assert.equal(sessionBadgeLabel("abcdef", 6), "abcdef");
});

test("truncates a long ASCII name with an ellipsis and no ANSI escapes", () => {
	const label = sessionBadgeLabel(REX_NAME, 24);
	assertPlain(label);
	assert.equal(label, "implementer(pi-01) | [1…");
	assert.equal(visibleWidth(label), 24);
});

test("truncates a long CJK name with an ellipsis and no ANSI escapes", () => {
	const label = sessionBadgeLabel("排查 pi 启动时 herdr-amq-adapter 冲突", 22);
	assertPlain(label);
	assert.equal(label, "排查 pi 启动时 herdr-…");
	assert.ok(visibleWidth(label) <= 22);
});

test("never splits a wide character to fit the ellipsis", () => {
	const label = sessionBadgeLabel("排查排查排查", 4);
	assertPlain(label);
	assert.equal(label, "排…");
	assert.ok(visibleWidth(label) <= 4);
});

test("strips escapes already present in the session name", () => {
	assert.equal(sessionBadgeLabel(`${ESC}[31mred${ESC}[0m`, 24), "red");
	const label = sessionBadgeLabel(`${ESC}[31m${REX_NAME}${ESC}[0m`, 10);
	assertPlain(label);
	assert.equal(label, "implement…");
});

test("strips Pi's APC cursor marker, OSC links, and stray controls", () => {
	const label = sessionBadgeLabel(`session-name-${CURSOR_MARKER}tail`, 60);
	assertPlain(label);
	assert.equal(label, "session-name-tail");
	assert.equal(sessionBadgeLabel(`${ESC}]8;;https://x.test${ESC}\\link${ESC}]8;;${ESC}\\`, 24), "link");
	assert.equal(sessionBadgeLabel(`a\x07b${ESC}c\x9bd`, 24), "abcd");
});

test("stays within very narrow widths", () => {
	for (const maxWidth of [0, 1, 2]) {
		for (const name of [REX_NAME, "排查排查排查"]) {
			const label = sessionBadgeLabel(name, maxWidth);
			assertPlain(label);
			assert.ok(visibleWidth(label) <= maxWidth, `${JSON.stringify(label)} exceeds ${maxWidth}`);
		}
	}
	assert.equal(sessionBadgeLabel(REX_NAME, 1), "…");
});

test("gives wide terminals room for long session names up to the cap", () => {
	assert.equal(sessionBadgeMaxWidth(100), 46);
	assert.equal(sessionBadgeMaxWidth(150), SESSION_BADGE_MAX_NAME_WIDTH);
	assert.equal(sessionBadgeMaxWidth(400), SESSION_BADGE_MAX_NAME_WIDTH);
	const label = sessionBadgeLabel(REX_NAME, sessionBadgeMaxWidth(150));
	assert.ok(label.startsWith("implementer(pi-01) | [1st-pi-curate-extensions]"), label);
});

test("keeps the badge within half of a narrow terminal", () => {
	for (let width = 12; width <= 160; width++) {
		const nameWidth = sessionBadgeMaxWidth(width);
		assert.ok(nameWidth >= 1);
		// The badge pads the name with one space on each side.
		assert.ok(nameWidth + 2 <= Math.floor(width / 2), `width ${width}: name ${nameWidth}`);
	}
});
