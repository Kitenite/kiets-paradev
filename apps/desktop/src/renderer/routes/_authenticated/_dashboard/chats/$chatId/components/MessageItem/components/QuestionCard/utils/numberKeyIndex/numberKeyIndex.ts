export const MAX_NUMBER_KEYS = 9;

interface KeyLike {
	key: string;
	altKey: boolean;
	ctrlKey: boolean;
	metaKey: boolean;
	shiftKey: boolean;
	repeat: boolean;
	defaultPrevented: boolean;
	target: EventTarget | null;
}

interface TargetLike {
	tagName?: string;
	isContentEditable?: boolean;
	closest?: (selector: string) => unknown;
}

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"]';

function isTypingOrOverlay(target: EventTarget | null): boolean {
	const element = target as TargetLike | null;
	if (!element) return false;
	if (element.isContentEditable) return true;
	if (element.tagName && TYPING_TAGS.has(element.tagName.toUpperCase()))
		return true;
	return Boolean(element.closest?.(OVERLAY));
}

/** The option a plain 1–9 key press picks, as a 0-based index below `count`; null for any other key or context. */
export function numberKeyIndex(event: KeyLike, count: number): number | null {
	if (
		event.defaultPrevented ||
		event.repeat ||
		event.altKey ||
		event.ctrlKey ||
		event.metaKey ||
		event.shiftKey
	)
		return null;
	if (!/^[1-9]$/.test(event.key)) return null;
	const index = Number(event.key) - 1;
	if (index >= Math.min(count, MAX_NUMBER_KEYS)) return null;
	if (isTypingOrOverlay(event.target)) return null;
	return index;
}
