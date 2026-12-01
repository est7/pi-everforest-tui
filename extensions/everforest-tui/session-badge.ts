import { truncateToWidth } from "@earendil-works/pi-tui";

// CSI sequences (colors, resets), plus OSC (hyperlinks, titles) and APC
// (Pi's zero-width CURSOR_MARKER) strings ended by BEL or ST.
const ANSI_PATTERN = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b[\]_][^\x07\x1b]*(?:\x07|\x1b\\)/g;
// C0/C1 controls left over from malformed or unknown sequences.
const CONTROL_PATTERN = /[\u0000-\u001f\u007f-\u009f]/g;

/** Widest session name the badge shows, however wide the terminal is. */
export const SESSION_BADGE_MAX_NAME_WIDTH = 60;

function toPlainText(value: string): string {
	return value.replace(ANSI_PATTERN, "").replace(CONTROL_PATTERN, "");
}

/**
 * Columns the badge may give the session name on a terminal `width` columns wide.
 *
 * The name takes at most half the border (minus the badge padding and a little
 * border on its left), capped at {@link SESSION_BADGE_MAX_NAME_WIDTH}.
 */
export function sessionBadgeMaxWidth(width: number): number {
	return Math.max(1, Math.min(SESSION_BADGE_MAX_NAME_WIDTH, Math.floor(width / 2) - 4));
}

/**
 * Plain-text session name sized for the editor badge, ending in `…` when cut.
 *
 * The badge colors each character separately, so the label must contain no
 * escape sequences or control characters: splitting one into characters leaks
 * visible fragments such as `[0m` or `_pi:c`. `truncateToWidth` also wraps the
 * ellipsis in `\x1b[0m` resets when it cuts, so the result is stripped again.
 */
export function sessionBadgeLabel(sessionName: string, maxWidth: number): string {
	return toPlainText(truncateToWidth(toPlainText(sessionName), maxWidth, "…"));
}
