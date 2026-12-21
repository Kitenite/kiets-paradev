import { describe, expect, test } from "bun:test";
import type { ToolBlock } from "@superset/chats-sync";
import type { PluginConnectRequest } from "@superset/shared/plugins/connect-request";
import { devConnectCall } from "./devConnectCall";

const REQUEST: PluginConnectRequest = {
	plugin: "google-calendar",
	connector: "google",
	connectorLabel: "Google",
	connectUrl: "https://api.paradev.test/api/connectors/google/connect",
	reason: "expired",
	accounts: [],
};

function tool(overrides: Partial<ToolBlock> = {}): ToolBlock {
	return {
		kind: "tool",
		id: "t1",
		title: "plugin_google_calendar: authenticate",
		toolKind: "other",
		status: "failed",
		input: {},
		output: "Ask the user to open https://… and authorize google.",
		ask: null,
		name: "mcp__plugin_google_calendar__authenticate",
		...overrides,
	};
}

describe("devConnectCall", () => {
	test("reads the request a Dev's authenticate call carried", () => {
		expect(
			devConnectCall(tool({ connect: { paradevConnectRequest: REQUEST } })),
		).toEqual({
			server: "google-calendar",
			request: REQUEST,
			source: "authenticate",
		});
	});

	test("without a request, finds the plugin from the server's namespace", () => {
		expect(devConnectCall(tool(), ["gmail", "google-calendar"])).toEqual({
			server: "google-calendar",
			request: null,
			source: "authenticate",
		});
		expect(devConnectCall(tool({ name: undefined }))).toMatchObject({
			server: "google_calendar",
		});
	});

	test("takes a setup request from Paradev, or the plugin it named", () => {
		const request = { ...REQUEST, reason: "not_installed" as const };
		const setup = (overrides: Partial<ToolBlock>) =>
			devConnectCall(
				tool({
					name: "mcp__paradev__plugins_request_connection",
					status: "completed",
					input: { plugin: "linear" },
					...overrides,
				}),
			);
		expect(setup({ connect: { paradevConnectRequest: request } })).toEqual({
			server: "google-calendar",
			request,
			source: "request",
		});
		expect(setup({})).toEqual({
			server: "linear",
			request: null,
			source: "request",
		});
		expect(setup({ status: "failed" })).toBeNull();
	});

	test("ignores running calls, other tools and authenticate outside a plugin", () => {
		expect(devConnectCall(tool({ status: "in_progress" }))).toBeNull();
		expect(
			devConnectCall(tool({ name: "mcp__plugin_gmail__search_emails" })),
		).toBeNull();
		expect(
			devConnectCall(tool({ name: "mcp__vendor__authenticate" })),
		).toBeNull();
		expect(devConnectCall(tool({ name: "bash", title: "bash ls" }))).toBeNull();
	});
});
