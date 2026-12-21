import { useLingui } from "@lingui/react/macro";
import type { TurnFailure } from "@superset/chats-core";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@superset/ui/collapsible";
import { useState } from "react";
import { LuRotateCw, LuTriangleAlert } from "react-icons/lu";
import { DevFace } from "renderer/routes/_authenticated/_dashboard/chats/components/DevFace";
import { failureReason } from "./utils/failureReason";

interface TurnFailureRowProps {
	failure: TurnFailure;
	devName: string;
	/** A group: the Dev's face goes beside the row. */
	isGroup: boolean;
	/** Runs the reply again for the same message; absent when it can't run again. */
	onRetry?: () => Promise<unknown>;
}

type RetryState = "idle" | "pending" | "sent";

/** A Dev's reply that failed, in the Dev's own row: what happened in plain words, "Try again", and the raw error under "Details". */
export function TurnFailureRow({
	failure,
	devName,
	isGroup,
	onRetry,
}: TurnFailureRowProps) {
	const { t } = useLingui();
	const [retry, setRetry] = useState<RetryState>("idle");
	const tryAgain = () => {
		if (!onRetry) return;
		setRetry("pending");
		onRetry().then(
			() => setRetry("sent"),
			() => setRetry("idle"),
		);
	};
	return (
		<div className="flex justify-start px-4 pt-2.5">
			{isGroup && (
				<div className="mr-2 flex w-6 shrink-0 items-end">
					<DevFace devId={failure.devId} size={24} />
				</div>
			)}
			<Collapsible className="flex max-w-[70%] min-w-0 flex-col gap-1.5 rounded-[20px] rounded-bl-md border border-destructive/30 bg-destructive/5 px-3.5 py-2 text-sm">
				<p className="flex items-start gap-2">
					<LuTriangleAlert
						aria-hidden
						className="mt-[3px] size-3.5 shrink-0 text-destructive"
					/>
					<span>
						{t({ message: `${devName} couldn't finish this reply.` })}{" "}
						<span className="text-muted-foreground">
							{t(failureReason(failure.error))}
						</span>
					</span>
				</p>
				<div className="flex items-center gap-1 pl-5">
					{failure.canRetry && onRetry && (
						<button
							type="button"
							onClick={tryAgain}
							disabled={retry !== "idle"}
							className="flex h-7 items-center gap-1.5 rounded-md bg-fill-selected px-2.5 font-medium text-xs hover:bg-fill-hover disabled:opacity-60"
						>
							<LuRotateCw aria-hidden className="size-3" />
							{retry === "pending"
								? t({ message: "Trying again…" })
								: retry === "sent"
									? t({ message: "Asked again" })
									: t({ message: "Try again" })}
						</button>
					)}
					<CollapsibleTrigger className="h-7 rounded-md px-2 text-muted-foreground text-xs hover:bg-fill-hover hover:text-foreground">
						{t({ message: "Details", context: "a failed reply's raw error" })}
					</CollapsibleTrigger>
				</div>
				<CollapsibleContent>
					<pre className="ml-5 max-h-40 select-text overflow-auto whitespace-pre-wrap break-words rounded-lg bg-background/60 px-2.5 py-2 font-mono text-muted-foreground text-xs">
						{failure.error}
					</pre>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
}
