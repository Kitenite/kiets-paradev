import { describe, expect, test } from "bun:test";
import type { LiveTurn, ToolBlock } from "@superset/chats-sync";
import { workingActivity } from "./workingActivity";

const DEVS = [{ id: "dev-iris", name: "Iris" }];

const tool = (change: Partial<ToolBlock>): ToolBlock => ({
	kind: "tool",
	id: "call-1",
	title: "",
	toolKind: "other",
	status: "in_progress",
	input: {},
	output: "",
	ask: null,
	...change,
});

const running = (blocks: LiveTurn["stream"]["blocks"]) => ({
	phase: "running" as const,
	stream: { inTurn: true, blocks },
});

describe("workingActivity", () => {
	test("a box that is starting is waking", () => {
		expect(
			workingActivity(
				{ phase: "waking", stream: { inTurn: false, blocks: [] } },
				DEVS,
			),
		).toEqual({ kind: "waking" });
	});

	test("between steps, and while it thinks, the Dev is thinking", () => {
		expect(workingActivity(running([]), DEVS)).toEqual({ kind: "thinking" });
		expect(
			workingActivity(running([tool({ status: "completed" })]), DEVS),
		).toEqual({ kind: "thinking" });
	});

	test("a running question waits on a person, and a running ask names the Dev asked", () => {
		expect(
			workingActivity(running([tool({ name: "question" })]), DEVS),
		).toEqual({
			kind: "waiting",
		});
		expect(workingActivity(running([tool({ ask: "Iris" })]), DEVS)).toEqual({
			kind: "asking",
			devId: "dev-iris",
		});
	});

	test("any other running tool is the activity, and text is a reply being written", () => {
		const search = tool({ name: "mcp__plugin_gmail__search" });
		expect(workingActivity(running([search]), DEVS)).toEqual({
			kind: "tool",
			tool: search,
		});
		expect(
			workingActivity(running([{ kind: "text", text: "Here" }]), DEVS),
		).toEqual({
			kind: "writing",
		});
	});
	test("a running app call held for its owner's answer is waiting", () => {
		const call = tool({ name: "mcp__plugin_gmail__send_email" });
		expect(workingActivity(running([call]), DEVS, true)).toEqual({
			kind: "waiting",
		});
	});
});
