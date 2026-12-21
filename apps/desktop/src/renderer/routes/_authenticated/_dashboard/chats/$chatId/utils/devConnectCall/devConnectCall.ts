import { type ToolBlock, toolRunning } from "@superset/chats-sync";
import { readPluginConnectRequest } from "@superset/shared/plugins/connect-request";
import type { PluginConnectCall } from "renderer/routes/_authenticated/_dashboard/components/PluginConnectCard";

export interface DevConnectCall extends PluginConnectCall {
	/** `authenticate` is served only for a plugin that is on for the Dev; a setup request may name any plugin. */
	source: "authenticate" | "request";
}

const MCP_TOOL = /^mcp__(.+?)__(.+)$/;
const TITLED_TOOL = /^(.+?): (.+)$/;
const PARADEV_SERVERS: ReadonlySet<string> = new Set(["paradev", "superset"]);
const PLUGIN_SERVER = "plugin_";

const namespaced = (plugin: string) => plugin.replace(/[^A-Za-z0-9_]/g, "_");

/** The tool a Dev called, from its name, or from its title (`plugin_gmail: authenticate`) on an older runner. */
function mcpTool(tool: ToolBlock): { server: string; name: string } | null {
	const match =
		(tool.name ? MCP_TOOL.exec(tool.name) : null) ??
		TITLED_TOOL.exec(tool.title);
	return match?.[1] && match[2] ? { server: match[1], name: match[2] } : null;
}

/**
 * The connect card a Dev's tool call stands for: its `authenticate` call for a
 * plugin that is not connected, or Paradev's `plugins_request_connection`.
 * `devPlugins` turns a server's namespace back into the plugin's own name.
 */
export function devConnectCall(
	tool: ToolBlock,
	devPlugins: readonly string[] = [],
): DevConnectCall | null {
	if (toolRunning(tool)) return null;
	const called = mcpTool(tool);
	if (!called) return null;
	const request = readPluginConnectRequest(tool.connect);
	if (
		PARADEV_SERVERS.has(called.server) &&
		called.name === "plugins_request_connection"
	) {
		if (request) return { server: request.plugin, request, source: "request" };
		const plugin = (tool.input as { plugin?: unknown } | null)?.plugin;
		return tool.status === "completed" && typeof plugin === "string"
			? { server: plugin, request: null, source: "request" }
			: null;
	}
	if (
		called.name !== "authenticate" ||
		!called.server.startsWith(PLUGIN_SERVER)
	) {
		return null;
	}
	const space = called.server.slice(PLUGIN_SERVER.length);
	return {
		server:
			request?.plugin ??
			devPlugins.find((plugin) => namespaced(plugin) === space) ??
			space,
		request,
		source: "authenticate",
	};
}
