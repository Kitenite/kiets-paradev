import type { ChatsPluginLevel } from "@superset/db/schema";

export type PluginLevel = ChatsPluginLevel;

export const PLUGIN_LEVELS = ["always", "ask", "never"] as const;

/**
 * The plugin route may run 300 s. The call itself needs some of that after
 * the owner answers, so the wait ends a minute earlier.
 */
export const APPROVAL_TIMEOUT_MS = 4 * 60_000;
/** What the box gives one call to an app whose writes may wait for an owner. */
export const HELD_CALL_TIMEOUT_S = 300;

export const DEFAULT_PLUGIN_LEVEL: PluginLevel = "ask";

interface ToolHints {
	annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
}

/**
 * A tool only reads when its server says so and does not also call it
 * destructive. A tool with no hints, or one the proxy could not look up,
 * changes things.
 */
export function toolKind(tool: ToolHints | undefined): "read" | "write" {
	const hints = tool?.annotations;
	return hints?.readOnlyHint === true && hints.destructiveHint !== true
		? "read"
		: "write";
}

export function levelFor(
	levels: Readonly<Record<string, PluginLevel>> | null | undefined,
	plugin: string,
): PluginLevel {
	const level = levels?.[plugin];
	return level && (PLUGIN_LEVELS as readonly string[]).includes(level)
		? level
		: DEFAULT_PLUGIN_LEVEL;
}

export type CallDecision = "run" | "ask" | "refuse";

export function decideCall(
	level: PluginLevel,
	kind: "read" | "write",
): CallDecision {
	if (kind === "read" || level === "always") return "run";
	return level === "never" ? "refuse" : "ask";
}

/** Whether a Dev at `level` is offered the tool at all: `never` hides what it may not run. */
export const offersTool = (level: PluginLevel, tool: ToolHints) =>
	decideCall(level, toolKind(tool)) !== "refuse";
