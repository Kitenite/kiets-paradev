import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";

/** The engine's own reasons (packages/trpc chats turns), in plain words; anything else is the runner's and stays in the details. */
const KNOWN: Record<string, MessageDescriptor> = {
	"it took too long": msg({ message: "It took too long and was stopped." }),
	"it could not start": msg({ message: "Its computer didn't start." }),
	"it was busy for too long": msg({
		message: "It was busy with other work for too long.",
	}),
};

export function failureReason(error: string): MessageDescriptor {
	return (
		KNOWN[error.trim()] ?? msg({ message: "Something went wrong on its side." })
	);
}
