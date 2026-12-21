import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import type { ToolBlock } from "@superset/chats-sync";
import { i18n } from "@superset/i18n";
import { getPluginByName } from "@superset/shared/plugins";

const translate = (message: MessageDescriptor) => i18n._(message);

/** The plugin catalog's name for Paradev itself, whose tools are `mcp__paradev__*`. */
const PARADEV_PLUGIN = "superset";

export interface ToolLabel {
	/** The plugin whose icon goes on the line; null for a built-in tool. */
	plugin: string | null;
	app: string;
	/** What the call does, or empty when the app says enough. */
	verb: string;
	/** The verb is a command or a path as written, set in mono. */
	isLiteral: boolean;
}

const words = (name: string) =>
	name
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.replace(/[_\s-]+/g, " ")
		.trim()
		.toLowerCase();

const capitalized = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

const baseName = (path: string) =>
	path.split("/").filter(Boolean).at(-1) ?? path;

function inputString(input: unknown, key: string): string | null {
	const value = (input as Record<string, unknown> | null | undefined)?.[key];
	return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** `mcp__<server>__<tool>` from the tool's name, or from an older trace's title, `<server>: <tool>`. */
function mcpParts(tool: ToolBlock): { server: string; action: string } | null {
	const found = tool.name
		? /^mcp__(.+?)__(.+)$/.exec(tool.name)
		: /^(plugin_[\w-]+|paradev): (\S+)$/.exec(tool.title);
	return found?.[1] && found[2] ? { server: found[1], action: found[2] } : null;
}

function appLabel(server: string, action: string): ToolLabel {
	const plugin = server.startsWith("plugin_")
		? server.slice("plugin_".length)
		: server === "paradev"
			? PARADEV_PLUGIN
			: null;
	const catalogName = plugin ?? server;
	const app =
		getPluginByName(catalogName)?.interface.displayName ??
		capitalized(words(plugin ?? server));
	const prefix = `${words(plugin ?? server)} `;
	const verb = words(action);
	return {
		plugin,
		app,
		verb: verb.startsWith(prefix) ? verb.slice(prefix.length) : verb,
		isLiteral: false,
	};
}

const builtIn = (
	app: MessageDescriptor,
	verb: string,
	isLiteral: boolean,
	t: typeof translate,
): ToolLabel => ({ plugin: null, app: t(app), verb, isLiteral });

/** A tool call's line in a Dev's turn: "Gmail · search emails", "Terminal · ls -la". */
export function toolLabel(tool: ToolBlock, t = translate): ToolLabel {
	const mcp = mcpParts(tool);
	if (mcp) return appLabel(mcp.server, mcp.action);
	const terminal = msg({ message: "Terminal", context: "a Dev's tool" });
	const files = msg({ message: "Files", context: "a Dev's tool" });
	const path = inputString(tool.input, "path");
	const name = tool.name ?? tool.title.split(" ")[0] ?? "";
	switch (name) {
		case "bash": {
			const command = inputString(tool.input, "command");
			return command
				? builtIn(terminal, command.split("\n")[0] ?? command, true, t)
				: builtIn(terminal, t(msg({ message: "run a command" })), false, t);
		}
		case "read":
		case "write":
		case "edit":
		case "ls":
			return path
				? builtIn(files, baseName(path), true, t)
				: builtIn(files, "", false, t);
		case "grep":
		case "find": {
			const pattern = inputString(tool.input, "pattern");
			return pattern
				? builtIn(files, pattern, true, t)
				: builtIn(files, t(msg({ message: "search" })), false, t);
		}
		case "tool_search":
			return builtIn(
				msg({ message: "Apps", context: "a Dev's tool" }),
				t(msg({ message: "find the right tool" })),
				false,
				t,
			);
		case "sketch":
			return builtIn(
				msg({ message: "Sketch", context: "a Dev's tool" }),
				inputString(tool.input, "title") ?? "",
				false,
				t,
			);
		default:
			return {
				plugin: null,
				app: name ? capitalized(words(name)) : tool.title,
				verb: "",
				isLiteral: false,
			};
	}
}
