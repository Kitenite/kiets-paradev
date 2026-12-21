import type { Message } from "@superset/chats-core";
import { type ToolBlock, tracedTurn } from "@superset/chats-sync";
import { useEffect, useState } from "react";
import { useDevConnect } from "../../../../../../providers/DevConnectProvider";
import {
	type DevConnectCall,
	devConnectCall,
} from "../../../../../../utils/devConnectCall";

export interface TurnConnectCall {
	id: string;
	call: DevConnectCall;
	tool: ToolBlock;
}

const CACHE_MAX = 100;
const NONE: TurnConnectCall[] = [];
const found = new Map<string, TurnConnectCall[]>();

function remember(messageId: string, calls: TurnConnectCall[]) {
	found.delete(messageId);
	found.set(messageId, calls);
	const oldest = found.keys().next().value;
	if (found.size > CACHE_MAX && oldest) found.delete(oldest);
}

/**
 * The connect cards in the stored turn that wrote a Dev's message, read
 * from its trace. Kept per message while the app runs; a turn whose trace
 * is not stored yet is read again on the next mount.
 */
export function useTurnConnectCalls(
	message: Message | undefined,
	devPlugins: readonly string[] | undefined,
): TurnConnectCall[] {
	const actions = useDevConnect();
	const messageId = message?.turnId ? message.id : null;
	const [calls, setCalls] = useState<TurnConnectCall[]>(
		() => (messageId && found.get(messageId)) || NONE,
	);
	useEffect(() => {
		if (!messageId || !actions) return;
		const known = found.get(messageId);
		if (known) {
			setCalls(known);
			return;
		}
		setCalls(NONE);
		let current = true;
		actions.messageDetails(messageId).then(
			(details) => {
				const traced = tracedTurn(details);
				if (!traced) return;
				const next = traced.turn.stream.blocks.flatMap((block) => {
					if (block.kind !== "tool") return [];
					const call = devConnectCall(block, devPlugins);
					return call ? [{ id: block.id, call, tool: block }] : [];
				});
				remember(messageId, next);
				if (current) setCalls(next);
			},
			() => {},
		);
		return () => {
			current = false;
		};
	}, [messageId, actions, devPlugins]);
	return calls;
}
