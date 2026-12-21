import type { ChatState, Message } from "@superset/chats-core";

const pending = (message: Message) =>
	message.question?.approval?.status === "pending";

/**
 * The pending approvals one Dev turn posted, oldest first, when `message` is
 * one of them: they show as one card. Empty for anything else.
 */
export function approvalStack(state: ChatState, message: Message): Message[] {
	if (!pending(message)) return [];
	if (!message.turnId) return [message];
	return state.messages
		.filter(
			(candidate) =>
				candidate.chatId === message.chatId &&
				candidate.turnId === message.turnId &&
				pending(candidate),
		)
		.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

/** A pending approval drawn in an earlier one's card, so it has no row of its own. */
export function isStackedBehind(state: ChatState, message: Message): boolean {
	const stack = approvalStack(state, message);
	return stack.length > 1 && stack[0]?.id !== message.id;
}
