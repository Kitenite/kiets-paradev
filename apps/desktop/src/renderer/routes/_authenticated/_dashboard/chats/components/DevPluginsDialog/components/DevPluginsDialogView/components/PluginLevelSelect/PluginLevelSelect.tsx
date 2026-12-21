import { useLingui } from "@lingui/react/macro";
import type { PluginLevel } from "@superset/chats-core";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@superset/ui/select";

interface PluginLevelSelectProps {
	appLabel: string;
	level: PluginLevel;
	onChange: (level: PluginLevel) => void;
}

/** Whether the Dev's changes in one app run, wait for the owner, or are refused. Reads always run. */
export function PluginLevelSelect({
	appLabel,
	level,
	onChange,
}: PluginLevelSelectProps) {
	const { t } = useLingui();
	return (
		<Select
			value={level}
			onValueChange={(value) => onChange(value as PluginLevel)}
		>
			<SelectTrigger
				size="sm"
				className="h-7 w-auto shrink-0 gap-1 text-xs"
				aria-label={t({ message: `Changes in ${appLabel}` })}
			>
				<SelectValue />
			</SelectTrigger>
			<SelectContent align="end">
				<SelectItem value="ask">{t({ message: "Ask first" })}</SelectItem>
				<SelectItem value="always">{t({ message: "Always allow" })}</SelectItem>
				<SelectItem value="never">{t({ message: "Read only" })}</SelectItem>
			</SelectContent>
		</Select>
	);
}
