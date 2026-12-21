import { useLingui } from "@lingui/react/macro";
import type { AppApproval, ChatState, Message } from "@superset/chats-core";
import { errorMessage } from "@superset/i18n/errors";
import { getPluginByName } from "@superset/shared/plugins";
import { useState } from "react";
import { cloudTrpc } from "renderer/lib/cloud-trpc";
import { approvalStack } from "../../utils/approvalStack";
import {
	type ApprovalAnswer,
	DevApprovalCardView,
} from "./components/DevApprovalCardView";

interface DevApprovalCardProps {
	state: ChatState;
	message: Message;
	approval: AppApproval;
}

/**
 * A held app call in the Dev chat. Pending approvals from one turn share the
 * card of the oldest, one at a time, with "Allow all".
 */
export function DevApprovalCard({
	state,
	message,
	approval,
}: DevApprovalCardProps) {
	const { t } = useLingui();
	const [index, setIndex] = useState(0);
	const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
	const answer = cloudTrpc.chats.answerApproval.useMutation();
	const stack = approvalStack(state, message)
		.map((item) => item.question?.approval)
		.filter((item): item is AppApproval => !!item && !sent.has(item.id));
	const current =
		stack.length > 1
			? (stack[Math.min(index, stack.length - 1)] ?? approval)
			: approval;
	const dev = message.authorDevId ? state.devs[message.authorDevId] : undefined;

	const send = async (targets: AppApproval[], decision: ApprovalAnswer) => {
		for (const target of targets) {
			await answer.mutateAsync({ approvalId: target.id, decision });
			setSent((before) => new Set(before).add(target.id));
		}
	};

	/** "Always allow" also lets the stacked calls to the same app through. */
	const answerCurrent = async (decision: ApprovalAnswer) => {
		await send([current], decision);
		if (decision !== "always") return;
		await send(
			stack.filter(
				(item) => item.id !== current.id && item.app === current.app,
			),
			"allow",
		);
	};

	return (
		<DevApprovalCardView
			approval={current}
			appLabel={
				getPluginByName(current.app)?.interface.displayName ?? current.app
			}
			devName={dev?.name ?? t({ message: "Your Dev" })}
			ownerName={
				state.members[current.ownerUserId]?.name ?? t({ message: "its owner" })
			}
			isOwner={current.ownerUserId === state.meId}
			isBusy={answer.isPending || sent.has(current.id)}
			error={
				answer.error
					? errorMessage(
							answer.error,
							t({ message: "Couldn't send your answer" }),
						)
					: null
			}
			stack={
				stack.length > 1
					? {
							index: Math.min(index, stack.length - 1),
							count: stack.length,
							onPrevious: () => setIndex((at) => Math.max(0, at - 1)),
							onNext: () =>
								setIndex((at) => Math.min(stack.length - 1, at + 1)),
							onAllowAll: () => void send(stack, "allow").catch(() => {}),
						}
					: undefined
			}
			onAnswer={(decision) => void answerCurrent(decision).catch(() => {})}
		/>
	);
}
