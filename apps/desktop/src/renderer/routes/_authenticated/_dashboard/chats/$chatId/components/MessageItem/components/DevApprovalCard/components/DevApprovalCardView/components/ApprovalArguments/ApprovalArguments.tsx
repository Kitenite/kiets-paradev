import { Trans } from "@lingui/react/macro";
import { cn } from "@superset/ui/utils";
import { useState } from "react";
import { LuChevronRight } from "react-icons/lu";

interface ApprovalArgumentsProps {
	tool: string;
	args: Record<string, unknown>;
}

/** The call exactly as the Dev made it, folded until someone asks to see it. */
export function ApprovalArguments({ tool, args }: ApprovalArgumentsProps) {
	const [isOpen, setOpen] = useState(false);
	return (
		<div className="flex flex-col gap-1.5">
			<button
				type="button"
				aria-expanded={isOpen}
				onClick={() => setOpen((open) => !open)}
				className="flex items-center gap-1 self-start text-muted-foreground text-xs hover:text-foreground"
			>
				<LuChevronRight
					className={cn("size-3 transition-transform", isOpen && "rotate-90")}
				/>
				{isOpen ? (
					<Trans>Hide the full request</Trans>
				) : (
					<Trans>View the full request</Trans>
				)}
			</button>
			{isOpen && (
				<pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-background px-3 py-2 font-mono text-[12px] leading-relaxed">
					<span className="text-muted-foreground">{tool}</span>
					{"\n"}
					{JSON.stringify(args, null, 2)}
				</pre>
			)}
		</div>
	);
}
