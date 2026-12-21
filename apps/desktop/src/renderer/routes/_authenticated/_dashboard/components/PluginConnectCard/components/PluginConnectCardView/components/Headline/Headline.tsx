import { Trans } from "@lingui/react/macro";
import type { PluginConnectRequest } from "@superset/shared/plugins/connect-request";
import type { PluginConnectPhase, PluginConnectStep } from "../../types";

interface CopyProps {
	request: PluginConnectRequest;
	displayName: string;
	agentName?: string;
	phase: PluginConnectPhase;
	step: PluginConnectStep;
}

export function Headline({
	request,
	displayName,
	agentName,
	phase,
	step,
}: CopyProps) {
	if (phase === "connected" || phase === "continued") {
		return request.connector ? (
			<Trans>{displayName} is connected</Trans>
		) : (
			<Trans>{displayName} is ready</Trans>
		);
	}
	if (step === "turn_on_agent" && agentName) {
		return (
			<Trans>
				Turn on {displayName} for {agentName}
			</Trans>
		);
	}
	switch (request.reason) {
		case "not_installed":
			return <Trans>Add {displayName}</Trans>;
		case "disabled":
			return <Trans>Turn on {displayName}</Trans>;
		case "not_connected":
			return <Trans>Connect {displayName}</Trans>;
		default:
			return <Trans>Reconnect {displayName}</Trans>;
	}
}
