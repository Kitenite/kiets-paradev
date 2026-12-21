import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { TurnFailureRow } from "./TurnFailureRow";

const meta = {
	component: TurnFailureRow,
	decorators: [
		(Story) => (
			<div className="mx-auto w-[720px] bg-background py-6">
				<Story />
			</div>
		),
	],
	args: {
		devName: "Relay",
		isGroup: false,
		failure: {
			devId: "dev-relay",
			turnId: "turn-1",
			error: "it took too long",
			canRetry: true,
		},
		onRetry: fn(() => Promise.resolve()),
	},
} satisfies Meta<typeof TurnFailureRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TookTooLong: Story = {
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(
			canvas.getByText("It took too long and was stopped."),
		).toBeVisible();
		await userEvent.click(canvas.getByRole("button", { name: /Try again/ }));
		await expect(args.onRetry).toHaveBeenCalledTimes(1);
		await waitFor(() =>
			expect(
				canvas.getByRole("button", { name: /Asked again/ }),
			).toBeDisabled(),
		);
	},
};

export const RetryRefused: Story = {
	args: { onRetry: fn(() => Promise.reject(new Error("refused"))) },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: /Try again/ }));
		await waitFor(() =>
			expect(canvas.getByRole("button", { name: /Try again/ })).toBeEnabled(),
		);
	},
};

export const RunnerErrorDetails: Story = {
	args: {
		isGroup: true,
		failure: {
			devId: "dev-relay",
			turnId: "turn-2",
			error:
				"400 invalid_request_error: messages.12.content.0.tool_use_id: unexpected `tool_use_id` found in `tool_result` blocks",
			canRetry: true,
		},
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(
			canvas.getByText("Something went wrong on its side."),
		).toBeVisible();
		await userEvent.click(canvas.getByRole("button", { name: "Details" }));
		await expect(
			await canvas.findByText(/invalid_request_error/),
		).toBeVisible();
	},
};

export const TaskTurnCannotRetry: Story = {
	args: {
		failure: {
			devId: "dev-relay",
			turnId: "turn-3",
			error: "it could not start",
			canRetry: false,
		},
	},
	play: async ({ canvasElement }) => {
		await expect(
			within(canvasElement).queryByRole("button", { name: /Try again/ }),
		).toBeNull();
	},
};
