import { Trans, useLingui } from "@lingui/react/macro";
import type { AppApproval } from "@superset/chats-core";
import { formatClockTime } from "@superset/i18n/format";
import { Badge } from "@superset/ui/badge";
import { Button } from "@superset/ui/button";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { ApprovalCard } from "renderer/components/ApprovalCard";
import { PluginIcon } from "renderer/components/PluginIcon";
import { ApprovalArguments } from "./components/ApprovalArguments";

export type ApprovalAnswer = "allow" | "always" | "deny";

export interface ApprovalStackControls {
	/** Zero-based. */
	index: number;
	count: number;
	onPrevious: () => void;
	onNext: () => void;
	onAllowAll: () => void;
}

interface DevApprovalCardViewProps {
	approval: AppApproval;
	/** The plugin's display name, e.g. "Gmail". */
	appLabel: string;
	devName: string;
	ownerName: string;
	/** Only the Dev's owner can answer. */
	isOwner: boolean;
	/** Several pending approvals from one turn, shown one at a time. */
	stack?: ApprovalStackControls;
	isBusy?: boolean;
	error?: string | null;
	onAnswer: (answer: ApprovalAnswer) => void;
}

const spoken = (tool: string) => tool.replace(/[_-]+/g, " ").trim();

/**
 * A Dev's call that changes something in one of its owner's apps, held
 * until the owner answers: the real call behind an expander, then one row
 * with what was decided.
 */
export function DevApprovalCardView({
	approval,
	appLabel,
	devName,
	ownerName,
	isOwner,
	stack,
	isBusy = false,
	error,
	onAnswer,
}: DevApprovalCardViewProps) {
	const { t } = useLingui();
	const action = approval.toolTitle || spoken(approval.tool);
	const isPending = approval.status === "pending";
	const icon = (
		<PluginIcon pluginName={approval.app} className="size-4 shrink-0" />
	);
	if (!isPending) {
		return (
			<ApprovalCard
				isPending={false}
				icon={icon}
				title={
					<span className="min-w-0 flex-1 truncate text-muted-foreground">
						{appLabel} · {action}
					</span>
				}
				badge={
					<Badge
						className="ml-auto shrink-0"
						variant={approval.status === "approved" ? "secondary" : "outline"}
					>
						{approval.status === "approved" ? (
							approval.always ? (
								<Trans>Always allowed</Trans>
							) : (
								<Trans>Allowed</Trans>
							)
						) : approval.status === "denied" ? (
							<Trans>Denied</Trans>
						) : (
							<Trans>Expired</Trans>
						)}
					</Badge>
				}
			>
				<ApprovalArguments tool={approval.tool} args={approval.arguments} />
			</ApprovalCard>
		);
	}
	const waitsUntil = formatClockTime(new Date(approval.expiresAt));
	const position = (stack?.index ?? 0) + 1;
	const total = stack?.count ?? 1;
	return (
		<ApprovalCard
			isPending
			icon={icon}
			title={
				<span className="min-w-0 flex-1 font-medium">
					{t({ message: `Allow ${devName} to ${action} in ${appLabel}?` })}
				</span>
			}
			badge={
				stack && (
					<span className="ml-auto flex shrink-0 items-center gap-0.5 text-muted-foreground text-xs tabular-nums">
						<button
							type="button"
							aria-label={t({ message: "Previous request" })}
							disabled={stack.index === 0}
							onClick={stack.onPrevious}
							className="rounded p-0.5 hover:bg-fill-hover disabled:opacity-40"
						>
							<LuChevronLeft className="size-3.5" />
						</button>
						<Trans>
							{position} of {total}
						</Trans>
						<button
							type="button"
							aria-label={t({ message: "Next request" })}
							disabled={stack.index >= stack.count - 1}
							onClick={stack.onNext}
							className="rounded p-0.5 hover:bg-fill-hover disabled:opacity-40"
						>
							<LuChevronRight className="size-3.5" />
						</button>
					</span>
				)
			}
		>
			<ApprovalArguments tool={approval.tool} args={approval.arguments} />
			{isOwner ? (
				<>
					<p className="text-muted-foreground text-xs">
						<Trans>
							Nothing runs until you answer. {devName} waits until {waitsUntil}.
						</Trans>
					</p>
					{error && <p className="text-destructive text-xs">{error}</p>}
					<div className="flex flex-wrap items-center justify-end gap-2">
						<Button
							size="sm"
							variant="outline"
							disabled={isBusy}
							onClick={() => onAnswer("deny")}
						>
							<Trans>Deny</Trans>
						</Button>
						<Button
							size="sm"
							variant="outline"
							disabled={isBusy}
							onClick={() => onAnswer("always")}
						>
							<Trans>Always allow for {appLabel}</Trans>
						</Button>
						{stack && (
							<Button
								size="sm"
								variant="outline"
								disabled={isBusy}
								onClick={stack.onAllowAll}
							>
								<Trans>Allow all</Trans>
							</Button>
						)}
						<Button
							size="sm"
							disabled={isBusy}
							onClick={() => onAnswer("allow")}
						>
							<Trans>Allow</Trans>
						</Button>
					</div>
				</>
			) : (
				<p
					className="text-muted-foreground text-xs"
					title={t({ message: `Only ${ownerName} can answer this` })}
				>
					<Trans>Waiting for {ownerName} to answer</Trans>
				</p>
			)}
		</ApprovalCard>
	);
}
