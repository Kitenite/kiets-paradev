import { useLingui } from "@lingui/react/macro";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@superset/ui/collapsible";
import { cn } from "@superset/ui/utils";
import { useMemo, useState } from "react";
import { LuChevronRight } from "react-icons/lu";
import { thoughtSummary } from "renderer/routes/_authenticated/_dashboard/utils/thoughtSummary";

interface ThoughtBlockProps {
	text: string;
	/** The Dev is still writing this thought. */
	isStreaming?: boolean;
}

/** The Dev's thinking, folded to its first paragraph on one line; the whole thought opens on request. */
export function ThoughtBlock({ text, isStreaming = false }: ThoughtBlockProps) {
	const { t } = useLingui();
	const [open, setOpen] = useState(false);
	const summary = useMemo(() => thoughtSummary(text), [text]);
	if (!text.trim()) return null;
	return (
		<Collapsible open={open} onOpenChange={setOpen} className="w-full">
			<CollapsibleTrigger className="group/thought -ml-1.5 flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[13px] text-muted-foreground hover:bg-fill-hover hover:text-foreground">
				<LuChevronRight
					aria-hidden
					className="size-3 shrink-0 transition-transform group-data-[state=open]/thought:rotate-90"
				/>
				<span
					className={cn(
						"min-w-0 truncate italic",
						isStreaming && "animate-thinking-pulse motion-reduce:animate-none",
					)}
				>
					{summary || t({ message: "Thought for a moment" })}
				</span>
			</CollapsibleTrigger>
			<CollapsibleContent>
				<p className="my-1 whitespace-pre-wrap border-border border-l-2 pl-3 text-[13px] text-muted-foreground italic leading-relaxed">
					{text.trim()}
				</p>
			</CollapsibleContent>
		</Collapsible>
	);
}
