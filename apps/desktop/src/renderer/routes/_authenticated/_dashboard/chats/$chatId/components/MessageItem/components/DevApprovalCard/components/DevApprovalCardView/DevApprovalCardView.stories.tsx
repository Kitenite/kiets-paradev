import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { DevApprovalCardView } from "./DevApprovalCardView";
import { SEND_EMAIL } from "./fixtures";

const meta = {
	component: DevApprovalCardView,
	args: {
		approval: SEND_EMAIL,
		appLabel: "Gmail",
		devName: "Pip",
		ownerName: "Priya",
		isOwner: true,
		onAnswer: fn(),
	},
	decorators: [
		(Story) => (
			<div className="w-[420px] p-6">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof DevApprovalCardView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PendingForOwner: Story = {
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		await userEvent.click(
			canvas.getByRole("button", { name: "View the full request" }),
		);
		await expect(canvas.getByText(/maya@acme\.dev/)).toBeVisible();
		await userEvent.click(
			canvas.getByRole("button", { name: "Always allow for Gmail" }),
		);
		await expect(args.onAnswer).toHaveBeenCalledWith("always");
	},
};

export const PendingForOthers: Story = {
	args: { isOwner: false },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("Waiting for Priya to answer")).toBeVisible();
		await expect(canvas.queryByRole("button", { name: "Allow" })).toBeNull();
	},
};

export const Stacked: Story = {
	args: {
		stack: {
			index: 1,
			count: 3,
			onPrevious: fn(),
			onNext: fn(),
			onAllowAll: fn(),
		},
	},
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("2 of 3")).toBeVisible();
		await userEvent.click(canvas.getByRole("button", { name: "Allow all" }));
		await expect(args.stack?.onAllowAll).toHaveBeenCalled();
	},
};

export const Sending: Story = {
	args: { isBusy: true },
};

export const FailedToSend: Story = {
	args: { error: "This request expired" },
};

export const Allowed: Story = {
	args: {
		approval: {
			...SEND_EMAIL,
			status: "approved",
			decidedBy: "owner-1",
			decidedAt: "2026-12-21T16:41:00.000Z",
		},
	},
};

export const AlwaysAllowed: Story = {
	args: {
		approval: {
			...SEND_EMAIL,
			status: "approved",
			always: true,
			decidedBy: "owner-1",
			decidedAt: "2026-12-21T16:41:00.000Z",
		},
	},
};

export const Denied: Story = {
	args: {
		approval: {
			...SEND_EMAIL,
			status: "denied",
			decidedBy: "owner-1",
			decidedAt: "2026-12-21T16:41:00.000Z",
		},
	},
};

export const Expired: Story = {
	args: { approval: { ...SEND_EMAIL, status: "expired" } },
};
