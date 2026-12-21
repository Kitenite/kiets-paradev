import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ChatState, Message, Question } from "@superset/chats-core";
import { StoryRouter } from "renderer/lib/storybook/StoryRouter";
import { expect, fn, within } from "storybook/test";
import { SEND_EMAIL } from "../MessageItem/components/DevApprovalCard/components/DevApprovalCardView/fixtures";
import { ChatThread } from "./ChatThread";
import {
	DEV_ID,
	LIVE,
	STATE,
	tool,
	turn,
} from "./components/WorkingRow/fixtures";

const CHAT_ID = "chat-relay";
const AT = "2026-12-21T16:30:00.000Z";

const approvalQuestion: Question = {
	id: "question-send",
	devId: DEV_ID,
	taskId: null,
	kind: "confirm",
	title: "Send an email with Gmail?",
	body: "",
	options: [],
	allowOther: false,
	placeholder: "",
	forUserId: "person-priya",
	status: "open",
	answer: null,
	typed: false,
	answeredBy: null,
	answeredAt: null,
	expiresAt: SEND_EMAIL.expiresAt,
	approval: { ...SEND_EMAIL, ownerUserId: "person-priya" },
};

const asked: Message = {
	id: "message-ask",
	chatId: CHAT_ID,
	authorId: "person-priya",
	text: "Send Maya the notes from Thursday's planning call",
	at: AT,
};

const approval: Message = {
	id: "message-approval",
	chatId: CHAT_ID,
	authorId: null,
	authorDevId: DEV_ID,
	text: "",
	at: AT,
	turnId: "turn-1",
	question: approvalQuestion,
};

const withMessages = (
	messages: Message[],
	change: Partial<ChatState> = {},
): ChatState => ({ ...STATE, ...change, messages });

const sendRunning = tool({
	id: "call-send",
	name: "mcp__plugin_gmail__send_email",
	title: "plugin_gmail: send_email",
	status: "in_progress",
	input: SEND_EMAIL.arguments,
	endedAt: undefined,
});

const linearAuthenticate = tool({
	id: "call-linear",
	name: "mcp__plugin_linear__authenticate",
	title: "plugin_linear: authenticate",
	status: "failed",
	output: "Linear is not connected",
	connect: {
		plugin: "linear",
		connector: "linear",
		connectorLabel: "Linear",
		connectUrl: null,
		reason: "not_connected",
		accounts: [],
	},
});

const meta = {
	component: ChatThread,
	decorators: [
		(Story) => (
			<div className="flex h-[640px] w-[900px] flex-col bg-background">
				<Story />
			</div>
		),
	],
	args: {
		state: withMessages([asked, approval]),
		chatId: CHAT_ID,
		isGroup: false,
		now: new Date(AT),
		highlightedId: null,
		actions: {
			reply: fn(),
			edit: fn(),
			copy: fn(),
			remove: fn(),
			retry: fn(),
			retryTurn: fn(() => Promise.resolve()),
			discard: fn(),
			jumpTo: fn(),
			answerQuestion: fn(),
			answerForm: fn(),
			skipQuestion: fn(),
			details: fn(),
			turnIntoTask: fn(),
			openTask: fn(),
			toggleTask: fn(),
			fileLink: fn(() => Promise.resolve("")),
			openFile: fn(),
		},
		onLoadOlder: fn(),
		intro: null,
		working: [
			turn({ stream: { inTurn: true, blocks: [sendRunning] }, since: 0 }),
		],
		live: LIVE,
		onStop: fn(() => Promise.resolve()),
	},
} satisfies Meta<typeof ChatThread>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ApprovalWhileWorking: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getAllByRole("button", { name: "Allow" })).toHaveLength(
			1,
		);
		await expect(
			canvas.getAllByRole("button", { name: "Stop Relay" }),
		).toHaveLength(1);
		await expect(canvas.getByRole("status")).toHaveTextContent(
			"Waiting for an answer…",
		);
	},
};

export const ConnectThenApproval: Story = {
	args: {
		state: withMessages([asked, approval], {
			meId: "person-sam",
			members: {
				...STATE.members,
				"person-sam": { id: "person-sam", name: "Sam" },
			},
		}),
		working: [
			turn({
				stream: {
					inTurn: true,
					blocks: [linearAuthenticate, sendRunning],
				},
			}),
		],
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("Connect Linear")).toBeVisible();
		await expect(canvas.queryByRole("button", { name: "Allow" })).toBeNull();
		await expect(
			canvas.getAllByRole("button", { name: "Stop Relay" }),
		).toHaveLength(1);
	},
};

export const DeniedThenFailed: Story = {
	args: {
		state: withMessages([
			asked,
			{
				...approval,
				question: {
					...approvalQuestion,
					status: "answered",
					answer: "no",
					answeredBy: "person-priya",
					answeredAt: AT,
					approval: {
						...SEND_EMAIL,
						ownerUserId: "person-priya",
						status: "denied",
						decidedBy: "person-priya",
						decidedAt: AT,
					},
				},
			},
			{
				id: "message-failed",
				chatId: CHAT_ID,
				authorId: null,
				text: "Relay couldn't reply: it took too long",
				at: AT,
				turnId: "turn-1",
				failure: {
					devId: DEV_ID,
					turnId: "turn-1",
					error: "it took too long",
					canRetry: true,
				},
			},
		]),
		working: [],
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(
			canvas.getAllByRole("button", { name: /Try again/ }),
		).toHaveLength(1);
		await expect(
			canvas.queryByRole("button", { name: "Stop Relay" }),
		).toBeNull();
	},
};

export const AppProblemNote: Story = {
	decorators: [
		(Story) => (
			<StoryRouter>
				<Story />
			</StoryRouter>
		),
	],
	args: {
		state: withMessages([
			asked,
			{
				id: "message-app-problem",
				chatId: CHAT_ID,
				authorId: null,
				text: "Relay says: Gmail couldn't be opened. Reconnect it in Plugins, then ask again.",
				at: AT,
			},
		]),
		working: [],
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(
			await canvas.findByRole("button", { name: "Reconnect" }),
		).toBeVisible();
	},
};
