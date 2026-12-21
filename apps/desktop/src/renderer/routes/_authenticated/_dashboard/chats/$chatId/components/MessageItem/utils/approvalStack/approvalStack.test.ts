import { describe, expect, test } from "bun:test";
import type { AppApproval, ChatState, Message } from "@superset/chats-core";
import { approvalStack, isStackedBehind } from "./approvalStack";

const approval = (status: AppApproval["status"]): AppApproval => ({
	id: crypto.randomUUID(),
	app: "gmail",
	tool: "send_email",
	toolTitle: null,
	arguments: {},
	status,
	always: false,
	ownerUserId: "owner",
	decidedBy: null,
	decidedAt: null,
	expiresAt: "2026-12-21T12:05:00.000Z",
});

const message = (
	id: string,
	at: string,
	turnId: string | null,
	status?: AppApproval["status"],
): Message =>
	({
		id,
		chatId: "chat",
		turnId,
		at,
		text: "",
		...(status
			? { question: { id: `q-${id}`, approval: approval(status) } }
			: {}),
	}) as unknown as Message;

const stateOf = (messages: Message[]) => ({ messages }) as ChatState;

describe("approvalStack", () => {
	const first = message("a", "2026-12-21T12:00:01.000Z", "turn", "pending");
	const second = message("b", "2026-12-21T12:00:02.000Z", "turn", "pending");
	const settled = message("c", "2026-12-21T12:00:03.000Z", "turn", "approved");
	const otherTurn = message("d", "2026-12-21T12:00:04.000Z", "t2", "pending");
	const state = stateOf([second, settled, otherTurn, first]);

	test("one turn's pending approvals stack oldest first", () => {
		expect(approvalStack(state, second).map((m) => m.id)).toEqual(["a", "b"]);
		expect(approvalStack(state, otherTurn).map((m) => m.id)).toEqual(["d"]);
		expect(approvalStack(state, settled)).toEqual([]);
	});

	test("only the oldest of a stack keeps its row", () => {
		expect(isStackedBehind(state, first)).toBe(false);
		expect(isStackedBehind(state, second)).toBe(true);
		expect(isStackedBehind(state, settled)).toBe(false);
		expect(isStackedBehind(state, otherTurn)).toBe(false);
	});
});
