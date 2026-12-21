import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { SyncStatusLabel } from "./SyncStatusLabel";

const meta = {
	component: SyncStatusLabel,
	args: { status: "live", isOnline: true },
} satisfies Meta<typeof SyncStatusLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Connecting: Story = {
	args: { status: "connecting" },
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
			"Connecting…",
		);
	},
};

export const Updating: Story = { args: { status: "updating" } };

export const Offline: Story = {
	args: { status: "connecting", isOnline: false },
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
			"Offline",
		);
	},
};

export const Live: Story = {
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).queryByRole("status")).toBeNull();
	},
};
