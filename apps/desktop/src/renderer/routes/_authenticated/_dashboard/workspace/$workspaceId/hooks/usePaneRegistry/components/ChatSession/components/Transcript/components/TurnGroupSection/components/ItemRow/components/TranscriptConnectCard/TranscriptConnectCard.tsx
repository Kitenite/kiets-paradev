import type { ReactNode } from "react";
import {
	type PluginConnectCall,
	PluginConnectCard,
} from "renderer/routes/_authenticated/_dashboard/components/PluginConnectCard";
import { useTurnFailureActions } from "../../../../../../../../providers/TurnFailureActionsProvider";
import { useTranscriptPlugins } from "../../../../../../providers/TranscriptPluginsProvider";

export function TranscriptConnectCard({
	call,
	fallback,
}: {
	call: PluginConnectCall;
	fallback: ReactNode;
}) {
	const plugins = useTranscriptPlugins();
	const actions = useTurnFailureActions();
	const restartAndContinue = actions?.restartAndContinue;
	return (
		<PluginConnectCard
			call={call}
			continuation={
				restartAndContinue
					? { blocked: actions.blocked, continue: restartAndContinue }
					: null
			}
			fallback={fallback}
			knownPlugins={plugins}
		/>
	);
}
