import { useLingui } from "@lingui/react/macro";
import type { ChatState } from "@superset/chats-core";
import type { PluginConnectRequest } from "@superset/shared/plugins/connect-request";
import type { ReactNode } from "react";
import {
	PluginConnectCard,
	PluginConnectCardView,
} from "renderer/routes/_authenticated/_dashboard/components/PluginConnectCard";
import { useDevConnect } from "../../providers/DevConnectProvider";
import type { DevConnectCall } from "../../utils/devConnectCall";

const titled = (plugin: string) =>
	plugin
		.split(/[-_]/)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");

const noop = () => {};

interface DevConnectCardProps {
	state: ChatState;
	devId: string;
	call: DevConnectCall;
	fallback: ReactNode;
	/** For the owner, shows nothing when the plugin was already usable: the card is from an earlier turn. */
	hideIfSatisfied?: boolean;
}

/**
 * A Dev asking for a plugin it cannot use yet. Only its owner can set the
 * plugin up, with their own account; everyone else sees whom it waits for.
 */
export function DevConnectCard({
	state,
	devId,
	call,
	fallback,
	hideIfSatisfied = false,
}: DevConnectCardProps) {
	const { t } = useLingui();
	const actions = useDevConnect();
	const dev = state.devs[devId];
	if (!dev?.ownerId) return fallback;
	const plugin = call.request?.plugin ?? call.server;

	if (dev.ownerId !== state.meId) {
		const displayName = titled(plugin);
		const request: PluginConnectRequest = call.request ?? {
			plugin,
			connector: null,
			connectorLabel: displayName,
			connectUrl: null,
			reason: "not_connected",
			accounts: [],
		};
		return (
			<PluginConnectCardView
				agentName={dev.name}
				canContinue={false}
				displayName={displayName}
				onConnect={noop}
				onContinue={noop}
				phase="needed"
				request={request}
				step="connect"
				waitingFor={
					state.members[dev.ownerId]?.name ?? t({ message: "its owner" })
				}
			/>
		);
	}

	return (
		<PluginConnectCard
			agent={{
				name: dev.name,
				hasPlugin:
					call.source === "authenticate"
						? true
						: dev.plugins
							? dev.plugins.includes(plugin)
							: null,
				turnOn: (name) =>
					actions ? actions.turnOnPlugin(devId, name) : Promise.resolve(false),
			}}
			call={call}
			continuation={
				actions
					? {
							blocked: false,
							continue: (displayName) =>
								actions.continueDev(devId, displayName),
						}
					: null
			}
			fallback={fallback}
			hideIfSatisfied={hideIfSatisfied}
		/>
	);
}
