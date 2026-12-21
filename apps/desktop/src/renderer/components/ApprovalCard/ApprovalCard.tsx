import { cn } from "@superset/ui/utils";
import type { ReactNode } from "react";

interface ApprovalCardProps {
	isPending: boolean;
	/** A settled card drawn right after what it answered: no frame of its own. */
	isFlush?: boolean;
	/** Sized by the caller; tint it with `pending` yourself. */
	icon: ReactNode;
	title?: ReactNode;
	/** The outcome of a settled card, at the end of its header. */
	badge?: ReactNode;
	children?: ReactNode;
}

/**
 * The frame of an agent's request for permission, in either chat: a warm
 * card while it waits, then one quiet row with its outcome.
 */
export function ApprovalCard({
	isPending,
	isFlush = false,
	icon,
	title,
	badge,
	children,
}: ApprovalCardProps) {
	return (
		<div
			className={cn(
				"flex flex-col gap-2.5",
				isPending
					? "rounded-xl border border-warning/30 bg-warning/[0.04] p-3"
					: isFlush
						? "px-1 py-0.5"
						: "rounded-xl border border-border/60 bg-muted/20 px-3 py-2",
			)}
		>
			<div className="flex min-w-0 items-center gap-2 text-sm">
				{icon}
				{title}
				{badge}
			</div>
			{children}
		</div>
	);
}
