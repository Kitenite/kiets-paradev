import { useLingui } from "@lingui/react/macro";
import type { SyncStatus } from "@superset/chats-sync";

interface SyncStatusLabelProps {
	status: SyncStatus;
	isOnline: boolean;
}

/** Whether the thread shown is current: "Offline", "Connecting…" or "Updating…"; nothing when live. */
export function SyncStatusLabel({ status, isOnline }: SyncStatusLabelProps) {
	const { t } = useLingui();
	const label = !isOnline
		? t({ message: "Offline", context: "chat sync status" })
		: status === "connecting"
			? t({ message: "Connecting…", context: "chat sync status" })
			: status === "updating"
				? t({ message: "Updating…", context: "chat sync status" })
				: null;
	if (!label) return null;
	return (
		<output className="shrink-0 whitespace-nowrap text-muted-foreground text-xs">
			{label}
		</output>
	);
}
