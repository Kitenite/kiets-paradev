import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { blocks, LIVE, STATE, tool, turn } from "./fixtures";
import { WorkingRow } from "./WorkingRow";

const meta = {
	component: WorkingRow,
	decorators: [
		(Story) => (
			<div className="mx-auto w-[720px] bg-background py-6">
				<Story />
			</div>
		),
	],
	args: {
		state: STATE,
		live: LIVE,
		turn: turn(),
		isGroup: false,
		onStop: fn(() => Promise.resolve()),
	},
} satisfies Meta<typeof WorkingRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Waking: Story = {
	args: { turn: turn({ phase: "waking", turnId: null }) },
};

export const Thinking: Story = {
	args: {
		turn: turn({ stream: { inTurn: true, blocks: [blocks.thought] } }),
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.queryByText(/If there are more than three/)).toBeNull();
		await expect(canvas.getByRole("status")).toHaveTextContent("Thinking…");
	},
};

export const UsingAnApp: Story = {
	args: {
		turn: turn({
			stream: {
				inTurn: true,
				blocks: [
					blocks.thought,
					blocks.command,
					blocks.search,
					blocks.readRunning,
				],
			},
		}),
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("status")).toHaveTextContent("Using Gmail…");
		await expect(
			canvas.queryByText("mcp__plugin_gmail__search_emails"),
		).toBeNull();
		await userEvent.click(
			canvas.getByRole("button", { name: /search emails/ }),
		);
		await expect(
			await canvas.findByText("mcp__plugin_gmail__search_emails"),
		).toBeVisible();
	},
};

export const CheckingWithAnotherDev: Story = {
	args: {
		isGroup: true,
		turn: turn({
			stream: {
				inTurn: true,
				blocks: [
					tool({
						id: "call-ask",
						name: "bash",
						title: "bash dev ask Iris",
						toolKind: "execute",
						status: "in_progress",
						input: { command: "dev ask Iris 'Is the launch on Thursday?'" },
						ask: "Iris",
						endedAt: undefined,
					}),
				],
			},
		}),
	},
};

export const WaitingOnAPerson: Story = {
	args: {
		turn: turn({
			stream: {
				inTurn: true,
				blocks: [
					tool({
						id: "call-question",
						name: "question",
						title: "question",
						status: "in_progress",
						endedAt: undefined,
					}),
				],
			},
		}),
	},
};

export const Stopping: Story = {
	args: {
		onStop: fn(() => new Promise<void>(() => {})),
		turn: turn({ stream: { inTurn: true, blocks: [blocks.thought] } }),
	},
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "Stop Relay" }));
		await expect(args.onStop).toHaveBeenCalledWith(
			expect.objectContaining({ devId: "dev-relay", groupId: "chat-relay" }),
		);
		await expect(
			canvas.getByRole("button", { name: "Stop Relay" }),
		).toBeDisabled();
		await expect(canvas.getByRole("status")).toHaveTextContent("Stopping…");
	},
};
