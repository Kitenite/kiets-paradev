import {
	askedDevId,
	type LiveTurn,
	type ToolBlock,
	toolRunning,
} from "@superset/chats-sync";

/** What a Dev at work is doing now, for its status line. */
export type WorkingActivity =
	| { kind: "waking" }
	| { kind: "thinking" }
	| { kind: "writing" }
	| { kind: "tool"; tool: ToolBlock }
	| { kind: "asking"; devId: string }
	| { kind: "waiting" };

/** The tool that puts a question card in the chat and waits for its answer. */
const QUESTION_TOOL = "question";

export function workingActivity(
	turn: Pick<LiveTurn, "phase" | "stream">,
	devs: { id: string; name: string }[],
	/** A card from this turn waits for a person: an app call held for approval, or a question. */
	isHeldForAnswer = false,
): WorkingActivity {
	if (turn.phase === "waking") return { kind: "waking" };
	const last = turn.stream.blocks.at(-1);
	if (last?.kind === "text") return { kind: "writing" };
	if (last?.kind !== "tool" || !toolRunning(last)) return { kind: "thinking" };
	if (last.name === QUESTION_TOOL || isHeldForAnswer)
		return { kind: "waiting" };
	const asked = last.ask ? askedDevId(last.ask, devs) : null;
	return asked
		? { kind: "asking", devId: asked }
		: { kind: "tool", tool: last };
}
