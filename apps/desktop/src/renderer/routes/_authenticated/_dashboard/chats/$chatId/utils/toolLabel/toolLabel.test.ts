import { describe, expect, test } from "bun:test";
import type { ToolBlock } from "@superset/chats-sync";
import { toolLabel } from "./toolLabel";

const tool = (change: Partial<ToolBlock>): ToolBlock => ({
	kind: "tool",
	id: "call-1",
	title: "",
	toolKind: "other",
	status: "completed",
	input: {},
	output: "",
	ask: null,
	...change,
});

describe("toolLabel", () => {
	test("a plugin's tool reads as its app and a verb, with the plugin for its icon", () => {
		expect(
			toolLabel(
				tool({
					name: "mcp__plugin_gmail__search_emails",
					title: "plugin_gmail: search_emails",
				}),
			),
		).toEqual({
			plugin: "gmail",
			app: "Gmail",
			verb: "search emails",
			isLiteral: false,
		});
	});

	test("a verb that repeats the app's name drops it", () => {
		expect(
			toolLabel(tool({ name: "mcp__plugin_linear__linear_createIssue" })).verb,
		).toBe("create issue");
	});

	test("an older trace without the tool's name is read from its title", () => {
		expect(toolLabel(tool({ title: "plugin_notion: search" }))).toMatchObject({
			plugin: "notion",
			verb: "search",
		});
	});

	test("Paradev's own tools use Paradev's icon", () => {
		expect(toolLabel(tool({ name: "mcp__paradev__tasks_list" }))).toMatchObject(
			{
				plugin: "superset",
				verb: "tasks list",
			},
		);
	});

	test("a shell command shows its first line as written", () => {
		expect(
			toolLabel(
				tool({
					name: "bash",
					title: "bash ls -la",
					input: { command: "ls -la\necho done" },
				}),
			),
		).toEqual({
			plugin: null,
			app: "Terminal",
			verb: "ls -la",
			isLiteral: true,
		});
	});

	test("a file tool shows the file's name, not its path", () => {
		expect(
			toolLabel(
				tool({ name: "read", input: { path: "/agent/notes/plan.md" } }),
			),
		).toMatchObject({ app: "Files", verb: "plan.md", isLiteral: true });
	});

	test("an unknown tool falls back to its name in words", () => {
		expect(
			toolLabel(tool({ name: "send_update", title: "send_update" })),
		).toEqual({
			plugin: null,
			app: "Send update",
			verb: "",
			isLiteral: false,
		});
	});
});
