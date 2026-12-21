import type { Meta, StoryObj } from "@storybook/react-vite";
import {
	expectReachableByTab,
	expectSoundLayout,
} from "renderer/lib/storybook/layoutChecks";
import { expect, fn, userEvent, within } from "storybook/test";
import {
	DISABLED,
	EXPIRED_ACCOUNTS,
	LONG_LABELS,
	NOT_CONNECTED,
	NOT_INSTALLED,
	REJECTED,
} from "./fixtures";
import { PluginConnectCardView } from "./PluginConnectCardView";

const meta = {
	component: PluginConnectCardView,
	decorators: [
		(Story, { parameters }) => (
			<div data-testid="pane" style={{ width: parameters.paneWidth ?? 640 }}>
				<Story />
			</div>
		),
	],
	args: {
		request: NOT_CONNECTED,
		displayName: "Linear",
		phase: "needed",
		step: "connect",
		canContinue: false,
		onConnect: fn(),
		onContinue: fn(),
	},
} satisfies Meta<typeof PluginConnectCardView>;

export default meta;
type Story = StoryObj<typeof meta>;

const card = (canvasElement: HTMLElement) =>
	canvasElement.querySelector("section") ?? canvasElement;

export const NotConnected: Story = {
	play: async ({ args, canvasElement }) => {
		const connect = within(canvasElement).getByRole("button", {
			name: "Connect Linear",
		});
		await expectReachableByTab(connect, 2);
		await userEvent.keyboard("{Enter}");
		await expect(args.onConnect).toHaveBeenCalledOnce();
	},
};

export const NotInstalled: Story = {
	args: { request: NOT_INSTALLED, step: "install" },
	play: async ({ args, canvasElement }) => {
		await userEvent.click(
			within(canvasElement).getByRole("button", {
				name: "Install and connect",
			}),
		);
		await expect(args.onConnect).toHaveBeenCalledOnce();
	},
};

export const Installing: Story = {
	args: { request: NOT_INSTALLED, step: "install", phase: "waiting" },
	play: async ({ canvasElement }) => {
		const view = within(canvasElement);
		await expect(
			view.getByRole("button", {
				name: "Installing",
			}),
		).toBeDisabled();
		await expect(
			view.queryByRole("button", {
				name: "Open again",
			}),
		).toBeNull();
	},
};

export const TurnedOff: Story = {
	args: { request: DISABLED, displayName: "Sentry", step: "turn_on" },
	play: async ({ canvasElement }) => {
		await expect(
			within(canvasElement).getByRole("button", {
				name: "Turn on Sentry",
			}),
		).toBeVisible();
	},
};

export const ExpiredAccounts: Story = {
	args: { request: EXPIRED_ACCOUNTS, displayName: "Gmail" },
};

export const SignInRejected: Story = {
	args: { request: REJECTED, displayName: "Slack" },
};

export const Waiting: Story = {
	args: { phase: "waiting" },
	play: async ({ args, canvasElement }) => {
		await userEvent.click(
			within(canvasElement).getByRole("button", {
				name: "Open again",
			}),
		);
		await expect(args.onConnect).toHaveBeenCalledOnce();
	},
};

export const Connected: Story = {
	args: { phase: "connected", canContinue: true },
	play: async ({ args, canvasElement }) => {
		await userEvent.click(
			within(canvasElement).getByRole("button", {
				name: "Continue",
			}),
		);
		await expect(args.onContinue).toHaveBeenCalledOnce();
	},
};

/** Connected elsewhere, or while the agent is busy: nothing to continue. */
export const ConnectedEarlier: Story = {
	args: { phase: "connected", canContinue: false },
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).queryByRole("button")).toBeNull();
	},
};

export const Continued: Story = {
	args: { phase: "continued" },
};

export const LongLabels: Story = {
	args: { request: LONG_LABELS, displayName: "Gmail" },
	play: async ({ canvasElement }) =>
		expectSoundLayout(
			card(canvasElement),
			canvasElement.querySelector("[data-testid=pane]"),
		),
};

export const Narrow: Story = {
	parameters: { paneWidth: 320 },
	args: { request: EXPIRED_ACCOUNTS, displayName: "Gmail" },
	play: async ({ canvasElement }) =>
		expectSoundLayout(
			card(canvasElement),
			canvasElement.querySelector("[data-testid=pane]"),
		),
};

/** A Dev chat: set up, but not switched on for the Dev that asked. */
export const DevTurnOnForDev: Story = {
	args: {
		request: NOT_CONNECTED,
		agentName: "Scout",
		step: "turn_on_agent",
	},
	play: async ({ args, canvasElement }) => {
		await userEvent.click(
			within(canvasElement).getByRole("button", {
				name: "Turn on for Scout",
			}),
		);
		await expect(args.onConnect).toHaveBeenCalledOnce();
	},
};

export const DevTurningOnForDev: Story = {
	args: {
		request: NOT_CONNECTED,
		agentName: "Scout",
		step: "turn_on_agent",
		phase: "waiting",
	},
	play: async ({ canvasElement }) => {
		await expect(
			within(canvasElement).getByRole("button", {
				name: "Turning on",
			}),
		).toBeDisabled();
	},
};

/** A Dev chat, seen by someone who is not the Dev's owner: no actions. */
export const DevWaitingForOwner: Story = {
	args: {
		request: EXPIRED_ACCOUNTS,
		displayName: "Gmail",
		agentName: "Scout",
		waitingFor: "Priya",
	},
	play: async ({ canvasElement }) => {
		const view = within(canvasElement);
		await expect(view.queryByRole("button")).toBeNull();
		await expect(view.queryByText("maya@acme.dev")).toBeNull();
	},
};

export const DevConnected: Story = {
	args: { agentName: "Scout", phase: "connected", canContinue: true },
};
