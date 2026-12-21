import type { ChatState } from "@superset/chats-core";
import {
	EMPTY_LIVE,
	EMPTY_STREAM,
	type LiveTurn,
	type ToolBlock,
} from "@superset/chats-sync";

export const DEV_ID = "dev-relay";
const CHAT_ID = "chat-relay";

export const STATE: ChatState = {
	meId: "person-priya",
	members: { "person-priya": { id: "person-priya", name: "Priya" } },
	devs: {
		[DEV_ID]: {
			id: DEV_ID,
			kind: "personal",
			name: "Relay",
			color: "#4F7CFF",
			ownerId: "person-priya",
			description: "Your personal Dev",
		},
		"dev-iris": {
			id: "dev-iris",
			kind: "group",
			name: "Iris",
			color: "#E0730C",
			ownerId: null,
			description: "The Dev of Launch",
		},
	},
	chats: [
		{
			id: CHAT_ID,
			title: "Relay",
			kind: "direct",
			memberIds: ["person-priya"],
			ownerIds: ["person-priya"],
			devIds: [DEV_ID, "dev-iris"],
		},
	],
	messages: [],
	tasks: [],
	apps: [],
};

export const LIVE = EMPTY_LIVE;

const THOUGHT =
	"Priya wants the three newest invoices from Acme. I'll search her inbox for messages from billing@acme.com this month, then pull the totals.\n\nIf there are more than three, I'll take the latest.";

export const tool = (change: Partial<ToolBlock>): ToolBlock => ({
	kind: "tool",
	id: "call-1",
	title: "",
	toolKind: "other",
	status: "completed",
	input: {},
	output: "",
	ask: null,
	startedAt: 1_000,
	endedAt: 1_800,
	...change,
});

export const turn = (change: Partial<LiveTurn> = {}): LiveTurn => ({
	devId: DEV_ID,
	groupId: CHAT_ID,
	turnId: "turn-1",
	parentTurnId: null,
	phase: "running",
	stream: EMPTY_STREAM,
	since: 0,
	...change,
});

export const blocks = {
	thought: { kind: "thought" as const, text: THOUGHT },
	search: tool({
		id: "call-search",
		name: "mcp__plugin_gmail__search_emails",
		title: "plugin_gmail: search_emails",
		input: { query: "from:billing@acme.com newer_than:30d" },
		output: "3 messages",
	}),
	readRunning: tool({
		id: "call-read",
		name: "mcp__plugin_gmail__read_email",
		title: "plugin_gmail: read_email",
		status: "in_progress",
		input: { id: "18c2f" },
		endedAt: undefined,
	}),
	command: tool({
		id: "call-bash",
		name: "bash",
		title: "bash ls notes",
		toolKind: "execute",
		input: { command: "ls notes" },
		output: "plan.md\ninvoices.md",
	}),
};
