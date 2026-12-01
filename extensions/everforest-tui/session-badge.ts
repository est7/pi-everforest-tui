import { truncateToWidth } from "@earendil-works/pi-tui";

// CSI sequences (colors, resets) and OSC sequences (hyperlinks, titles).
const ANSI_PATTERN = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;

/** Widest session name the badge shows, however wide the terminal is. */
export const SESSION_BADGE_MAX_NAME_WIDTH = 60;

function stripAnsi(value: string): string {
	return value.replace(ANSI_PATTERN, "");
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
 * escape sequences: `truncateToWidth` wraps the ellipsis in `\x1b[0m` resets
 * when it cuts, and splitting a reset into characters leaks a visible `[0m`.
 */
export function sessionBadgeLabel(sessionName: string, maxWidth: number): string {
	return stripAnsi(truncateToWidth(stripAnsi(sessionName), maxWidth, "…"));
}
