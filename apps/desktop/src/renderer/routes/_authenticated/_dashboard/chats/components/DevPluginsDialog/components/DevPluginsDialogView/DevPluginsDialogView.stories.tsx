import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Dev } from "@superset/chats-core";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DevPluginsDialogView } from "./DevPluginsDialogView";

const INSTALLED = [
	{
		name: "autumn",
		displayName: "Autumn",
		accounts: ["Paradev"],
		connection: null,
	},
	{
		name: "circleback",
		displayName: "Circleback",
		accounts: [],
		connection: "not_connected" as const,
	},
	{ name: "exa", displayName: "Exa", accounts: [], connection: null },
	{
		name: "github",
		displayName: "GitHub",
		accounts: ["priya-nair"],
		connection: "connected" as const,
	},
	{
		name: "linear",
		displayName: "Linear",
		accounts: ["priya@paradev.com"],
		connection: "reconnect" as const,
	},
	{
		name: "notion",
		displayName: "Notion",
		accounts: ["priya@paradev.com"],
		connection: "connected" as const,
	},
	{
		name: "sentry",
		displayName: "Sentry",
		accounts: ["paradev"],
		connection: "connected" as const,
	},
	{
		name: "slack",
		displayName: "Slack",
		accounts: ["Paradev"],
		connection: "connected" as const,
	},
];

const ALL_NAMES = INSTALLED.map((plugin) => plugin.name);

const DEV: Dev = {
	id: "dev_scout",
	kind: "personal",
	name: "Scout",
	color: "#7C5CFF",
	ownerId: "user_priya",
	description: "Your personal Dev",
	paradevAccess: true,
	plugins: ["github", "linear"],
};

const selectAll = async () => {
	const dialog = await within(document.body).findByRole("dialog");
	await waitFor(() => expect(dialog).toBeVisible());
	return within(dialog).getByRole("checkbox", { name: "Select all" });
};

const save = () =>
	userEvent.click(within(document.body).getByRole("button", { name: "Save" }));

const meta = {
	component: DevPluginsDialogView,
	args: {
		dev: DEV,
		installed: INSTALLED,
		hasLoadError: false,
		onRetryLoad: fn(),
		onConnect: fn(),
		onGetMorePlugins: fn(),
		onOpenChange: fn(),
		onSave: fn(async () => true),
	},
} satisfies Meta<typeof DevPluginsDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SomeOn: Story = {
	play: async () => {
		await expect(await selectAll()).toHaveAttribute("aria-checked", "mixed");
	},
};

export const AllOn: Story = {
	args: { dev: { ...DEV, plugins: ALL_NAMES } },
	play: async () => {
		await expect(await selectAll()).toBeChecked();
	},
};

export const NoneOn: Story = {
	args: { dev: { ...DEV, paradevAccess: false, plugins: [] } },
	play: async () => {
		await expect(await selectAll()).not.toBeChecked();
	},
};

export const SelectsAllFromSome: Story = {
	play: async ({ args }) => {
		await userEvent.click(await selectAll());
		await save();
		await waitFor(() =>
			expect(args.onSave).toHaveBeenCalledWith({
				paradevAccess: true,
				plugins: ALL_NAMES,
				pluginLevels: {},
			}),
		);
	},
};

export const ClearsAllWhenAllOn: Story = {
	args: { dev: { ...DEV, plugins: ALL_NAMES } },
	play: async ({ args }) => {
		await userEvent.click(await selectAll());
		await save();
		await waitFor(() =>
			expect(args.onSave).toHaveBeenCalledWith({
				paradevAccess: false,
				plugins: [],
				pluginLevels: {},
			}),
		);
	},
};

export const SetsHowChangesRun: Story = {
	args: { dev: { ...DEV, pluginLevels: { github: "always" } } },
	play: async ({ args }) => {
		const dialog = within(await within(document.body).findByRole("dialog"));
		await expect(
			dialog.getByRole("combobox", { name: "Changes in GitHub" }),
		).toHaveTextContent("Always allow");
		await userEvent.click(
			dialog.getByRole("combobox", { name: "Changes in Linear" }),
		);
		await userEvent.click(
			await within(document.body).findByRole("option", { name: "Read only" }),
		);
		await save();
		await waitFor(() =>
			expect(args.onSave).toHaveBeenCalledWith({
				paradevAccess: true,
				plugins: ["github", "linear"],
				pluginLevels: { github: "always", linear: "never" },
			}),
		);
	},
};

export const Loading: Story = {
	args: { installed: undefined },
	play: async () => {
		await expect(await selectAll()).toBeDisabled();
	},
};

export const LoadFailed: Story = {
	args: { installed: undefined, hasLoadError: true },
};

/** A plugin that is on but cannot reach its account says so, with a way to fix it. */
export const ConnectFromRow: Story = {
	play: async ({ args }) => {
		const dialog = within(await within(document.body).findByRole("dialog"));
		await userEvent.click(
			dialog.getByRole("button", { name: "Reconnect Linear" }),
		);
		await expect(args.onConnect).toHaveBeenCalledWith("linear");
		await expect(
			dialog.queryByRole("button", { name: "Connect GitHub" }),
		).toBeNull();
	},
};
