import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { type ChatState, chatDevs, messagesOf } from "@superset/chats-core";
import type { LiveTurn, LiveTurns } from "@superset/chats-sync";
import { useState } from "react";
import { LuSquare } from "react-icons/lu";
import { DevFace } from "renderer/routes/_authenticated/_dashboard/chats/components/DevFace";
import { toolLabel } from "../../../../utils/toolLabel";
import { TurnBlocks } from "../../../TurnBlocks";
import { WorkingLine } from "../../../TurnBlocks/components/WorkingLine";
import { type WorkingActivity, workingActivity } from "./utils/workingActivity";

interface WorkingRowProps {
	state: ChatState;
	live: LiveTurns;
	turn: LiveTurn;
	/** A group: the Dev's name and face go with its row. */
	isGroup: boolean;
	/** Ends the Dev's work in this chat; absent where nobody may stop it. */
	onStop?: (turn: LiveTurn) => Promise<unknown>;
}

/**
 * A Dev at work, at the end of the thread while its turn runs: what it does
 * as it happens, folded quiet, over one status line with a Stop control. Its
 * reply arrives as a normal message.
 */
export function WorkingRow({
	state,
	live,
	turn,
	isGroup,
	onStop,
}: WorkingRowProps) {
	const { t } = useLingui();
	const [isStopping, setStopping] = useState(false);
	const name = state.devs[turn.devId]?.name ?? "";
	const chat = state.chats.find((candidate) => candidate.id === turn.groupId);
	const devs = chat ? chatDevs(state, chat) : [];
	const isHeldForAnswer =
		turn.turnId !== null &&
		messagesOf(state, turn.groupId).some(
			(message) =>
				message.turnId === turn.turnId && message.question?.status === "open",
		);
	const activity = workingActivity(turn, devs, isHeldForAnswer);
	const status = t(statusLabel(activity, state));

	const stop = () => {
		if (!onStop) return;
		setStopping(true);
		onStop(turn).catch(() => setStopping(false));
	};

	return (
		// biome-ignore lint/a11y/useSemanticElements: a named group that is not a live region or a form
		<div
			role="group"
			aria-label={t({ message: `${name} is working` })}
			className="flex justify-start px-4 pt-2.5"
		>
			{isGroup && (
				<div className="mr-2 flex w-6 shrink-0 items-end">
					<DevFace devId={turn.devId} size={24} />
				</div>
			)}
			<div className="flex w-[85%] min-w-0 flex-col items-start">
				{isGroup && (
					<span className="mb-0.5 px-3.5 text-xs text-muted-foreground">
						{name}
					</span>
				)}
				<div className="flex w-full min-w-0 flex-col gap-0.5 rounded-[20px] rounded-bl-md border border-border/60 px-3.5 py-2 text-sm leading-relaxed">
					{turn.phase === "running" && turn.stream.blocks.length > 0 && (
						<TurnBlocks state={state} live={live} turn={turn} isLive />
					)}
					<div className="flex min-w-0 items-center gap-2">
						<div className="min-w-0 flex-1">
							<WorkingLine
								label={isStopping ? t({ message: "Stopping…" }) : status}
							/>
						</div>
						{onStop && (
							<button
								type="button"
								onClick={stop}
								disabled={isStopping}
								aria-label={t({ message: `Stop ${name}` })}
								className="flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 text-muted-foreground text-xs hover:bg-fill-hover hover:text-foreground disabled:opacity-50"
							>
								<LuSquare aria-hidden className="size-3 fill-current" />
								{t({ message: "Stop", context: "stop a Dev's work" })}
							</button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

function statusLabel(
	activity: WorkingActivity,
	state: ChatState,
): MessageDescriptor {
	switch (activity.kind) {
		case "waking":
			return msg({ message: "Waking up…" });
		case "writing":
			return msg({ message: "Writing a reply…" });
		case "waiting":
			return msg({ message: "Waiting for an answer…" });
		case "asking": {
			const asked = state.devs[activity.devId]?.name ?? "";
			return msg({ message: `Checking with ${asked}…` });
		}
		case "tool": {
			const { plugin, app } = toolLabel(activity.tool);
			return plugin
				? msg({ message: `Using ${app}…` })
				: msg({ message: "Working…" });
		}
		case "thinking":
			return msg({ message: "Thinking…" });
	}
}
