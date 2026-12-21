import { ChatMarkdown } from "@superset/chat-ui/ChatMarkdown";
import { type ChatState, chatDevs } from "@superset/chats-core";
import {
	askedDevId,
	type LiveTurn,
	type LiveTurns,
} from "@superset/chats-sync";
import { devConnectCall } from "../../utils/devConnectCall";
import { DevConnectCard } from "../DevConnectCard";
import { AskToolItem } from "./components/AskToolItem";
import { CompactionItem } from "./components/CompactionItem";
import { SubagentToolItem } from "./components/SubagentToolItem";
import { ThoughtBlock } from "./components/ThoughtBlock";
import { ToolCallItem } from "./components/ToolCallItem";

interface TurnBlocksProps {
	state: ChatState;
	live: LiveTurns;
	turn: LiveTurn;
	/** The turn is still running: its last thought is still being written. */
	isLive?: boolean;
}

/**
 * What a Dev did in a turn, in order: its text, its thinking, its tool calls
 * (asks and helpers nested), and where its context was compacted.
 */
export function TurnBlocks({
	state,
	live,
	turn,
	isLive = false,
}: TurnBlocksProps) {
	const chat = state.chats.find((candidate) => candidate.id === turn.groupId);
	const devs = chat ? chatDevs(state, chat) : [];
	const lastIndex = turn.stream.blocks.length - 1;
	return (
		<div className="flex min-w-0 flex-col gap-0.5">
			{turn.stream.blocks.map((block, index) => {
				if (block.kind === "text") {
					// biome-ignore lint/suspicious/noArrayIndexKey: blocks only append, so the index is the block's identity
					return <ChatMarkdown key={index}>{block.text}</ChatMarkdown>;
				}
				if (block.kind === "thought") {
					return (
						<ThoughtBlock
							// biome-ignore lint/suspicious/noArrayIndexKey: blocks only append, so the index is the block's identity
							key={index}
							text={block.text}
							isStreaming={isLive && index === lastIndex}
						/>
					);
				}
				if (block.kind === "compaction") {
					return <CompactionItem key={block.id} block={block} />;
				}
				if (block.subagents) {
					return (
						<SubagentToolItem
							key={block.id}
							state={state}
							live={live}
							parent={turn}
							tool={block}
						/>
					);
				}
				const asked = block.ask ? askedDevId(block.ask, devs) : null;
				if (asked) {
					return (
						<AskToolItem
							key={block.id}
							state={state}
							live={live}
							parent={turn}
							tool={block}
							devId={asked}
						/>
					);
				}
				const connect = devConnectCall(block, state.devs[turn.devId]?.plugins);
				if (connect) {
					return (
						<DevConnectCard
							key={block.id}
							state={state}
							devId={turn.devId}
							call={connect}
							fallback={<ToolCallItem tool={block} />}
						/>
					);
				}
				return <ToolCallItem key={block.id} tool={block} />;
			})}
		</div>
	);
}
