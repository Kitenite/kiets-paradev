import { Trans } from "@lingui/react/macro";
import type { ChatState } from "@superset/chats-core";
import { useNavigate } from "@tanstack/react-router";
import { usePluginCatalog } from "renderer/hooks/usePluginCatalog";

const titled = (name: string) =>
	name
		.split(/[-_]/)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");

/**
 * "Reconnect" on a note that a Dev could not open an app, for the Dev's
 * owner: the app's page with its sign-in open, or Plugins for several.
 */
export function AppProblemAction({
	state,
	note,
}: {
	state: ChatState;
	note: { devName: string; apps: string[] };
}) {
	const navigate = useNavigate();
	const { plugins } = usePluginCatalog();
	const owns = Object.values(state.devs).some(
		(dev) => dev.name === note.devName && dev.ownerId === state.meId,
	);
	if (!owns) return null;
	const [only] = note.apps;
	const plugin =
		note.apps.length === 1 && only
			? plugins.find(
					(entry) =>
						entry.interface.displayName === only || titled(entry.name) === only,
				)
			: undefined;
	return (
		<button
			type="button"
			className="shrink-0 font-medium text-foreground underline-offset-2 hover:underline"
			onClick={() =>
				plugin
					? void navigate({
							to: "/plugins/$pluginName",
							params: { pluginName: plugin.name },
							search: { connect: true },
						})
					: void navigate({ to: "/plugins" })
			}
		>
			<Trans>Reconnect</Trans>
		</button>
	);
}
