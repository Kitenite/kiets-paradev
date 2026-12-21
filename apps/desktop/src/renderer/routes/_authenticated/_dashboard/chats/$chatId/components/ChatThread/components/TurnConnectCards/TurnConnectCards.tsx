import type { ChatState, Message } from "@superset/chats-core";
import type { LiveTurn } from "@superset/chats-sync";
import { DevConnectCard } from "../../../DevConnectCard";
import { useTurnConnectCalls } from "./hooks/useTurnConnectCalls";

interface TurnConnectCardsProps {
	state: ChatState;
	/** The newest message in the thread. */
	last: Message | undefined;
	working: LiveTurn[];
	isGroup: boolean;
}

/**
 * The connect cards of the turn that wrote the newest message, when a Dev
 * wrote it or it is the note that the Dev's reply failed: its turn is over,
 * so its working row is gone, but the card is what the person acts on.
 */
export function TurnConnectCards({
	state,
	last,
	working,
	isGroup,
}: TurnConnectCardsProps) {
	const devId = last?.authorDevId ?? last?.failure?.devId;
	const busy = working.some((turn) => turn.devId === devId);
	const calls = useTurnConnectCalls(
		devId && !busy ? last : undefined,
		devId ? state.devs[devId]?.plugins : undefined,
	);
	if (!devId || busy || calls.length === 0) return null;
	return (
		<div className="flex justify-start px-4 pt-1.5">
			{isGroup && <div className="mr-2 w-6 shrink-0" />}
			<div className="flex w-full max-w-[70%] min-w-0 flex-col gap-1.5">
				{calls.map(({ id, call }) => (
					<DevConnectCard
						key={id}
						state={state}
						devId={devId}
						call={call}
						fallback={null}
						hideIfSatisfied
					/>
				))}
			</div>
		</div>
	);
}
