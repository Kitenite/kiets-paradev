import { Trans, useLingui } from "@lingui/react/macro";
import type { Dev, PluginLevel } from "@superset/chats-core";
import { SpinningIcon } from "@superset/ui/atoms/SpinningIcon";
import { Badge } from "@superset/ui/badge";
import { Button } from "@superset/ui/button";
import { Checkbox } from "@superset/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@superset/ui/dialog";
import { Switch } from "@superset/ui/switch";
import { type ReactNode, useState } from "react";
import { LuLoader } from "react-icons/lu";
import { PluginIcon } from "renderer/components/PluginIcon";
import type { PluginConnection } from "../../utils/pluginConnection";
import { PluginLevelSelect } from "./components/PluginLevelSelect";

interface InstalledPlugin {
	name: string;
	displayName: string;
	accounts: string[];
	/** Null for a plugin with no account, or while it loads. */
	connection: PluginConnection | null;
}

interface DevPluginsDialogViewProps {
	dev: Dev;
	/** Undefined until the owner's plugins have loaded. */
	installed: InstalledPlugin[] | undefined;
	hasLoadError: boolean;
	onRetryLoad: () => void;
	/** Opens the sign-in for a plugin's account. */
	onConnect: (plugin: string) => void;
	onGetMorePlugins: () => void;
	onOpenChange: (open: boolean) => void;
	/** Resolves to whether it saved. */
	onSave: (patch: {
		paradevAccess: boolean;
		plugins: string[];
		pluginLevels: Record<string, PluginLevel>;
	}) => Promise<boolean>;
}

export function DevPluginsDialogView({
	dev,
	installed,
	hasLoadError,
	onRetryLoad,
	onConnect,
	onGetMorePlugins,
	onOpenChange,
	onSave,
}: DevPluginsDialogViewProps) {
	const { t } = useLingui();
	const [paradevAccess, setParadevAccess] = useState(
		dev.paradevAccess ?? false,
	);
	const [plugins, setPlugins] = useState(dev.plugins ?? []);
	const [pluginLevels, setPluginLevels] = useState(dev.pluginLevels ?? {});
	const [isBusy, setBusy] = useState(false);
	const installedNames = installed?.map((plugin) => plugin.name) ?? [];
	const isAllOn =
		paradevAccess && installedNames.every((name) => plugins.includes(name));
	const isSomeOn =
		paradevAccess || installedNames.some((name) => plugins.includes(name));
	const setAll = (isOn: boolean) => {
		setParadevAccess(isOn);
		setPlugins((current) => {
			const notListed = current.filter(
				(name) => !installedNames.includes(name),
			);
			return isOn ? [...notListed, ...installedNames] : notListed;
		});
	};
	const save = async () => {
		if (isBusy) return;
		setBusy(true);
		const isSaved = await onSave({ paradevAccess, plugins, pluginLevels });
		setBusy(false);
		if (isSaved) onOpenChange(false);
	};
	const row = (
		key: string,
		icon: string,
		label: string,
		detail: string | null,
		isOn: boolean,
		onChange: (isOn: boolean) => void,
		connection: PluginConnection | null = null,
		level: ReactNode = null,
	) => (
		<div
			key={key}
			className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-fill-hover"
		>
			<label
				htmlFor={`dev-plugin-${key}`}
				className="flex min-w-0 flex-1 items-center gap-3"
			>
				<PluginIcon pluginName={icon} className="size-6" />
				<span className="flex min-w-0 flex-1 flex-col">
					<span className="flex min-w-0 items-center gap-2">
						<span className="truncate font-medium text-sm">{label}</span>
						{connection === "connected" && (
							<Badge className="shrink-0" variant="secondary">
								<Trans>Connected</Trans>
							</Badge>
						)}
						{connection === "not_connected" && (
							<Badge className="shrink-0" variant="outline">
								<Trans>Not connected</Trans>
							</Badge>
						)}
						{connection === "reconnect" && (
							<Badge
								className="shrink-0 border-warning/40 text-warning"
								variant="outline"
							>
								<Trans>Reconnect required</Trans>
							</Badge>
						)}
					</span>
					{detail && (
						<span className="truncate text-muted-foreground text-xs">
							{detail}
						</span>
					)}
				</span>
			</label>
			{(connection === "not_connected" || connection === "reconnect") && (
				<Button
					type="button"
					size="sm"
					variant="outline"
					aria-label={
						connection === "reconnect"
							? t({ message: `Reconnect ${label}` })
							: t({ message: `Connect ${label}` })
					}
					onClick={() => onConnect(key)}
				>
					{connection === "reconnect" ? (
						<Trans>Reconnect</Trans>
					) : (
						<Trans>Connect</Trans>
					)}
				</Button>
			)}
			{isOn && level}
			<Switch
				id={`dev-plugin-${key}`}
				checked={isOn}
				onCheckedChange={onChange}
			/>
		</div>
	);
	return (
		<Dialog open onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>
						<Trans>Plugins for {dev.name}</Trans>
					</DialogTitle>
					<DialogDescription>
						<Trans>
							What it can use as you. It uses your accounts, also when someone
							else asks it in a group.
						</Trans>
					</DialogDescription>
				</DialogHeader>
				<div className="-mx-2 flex flex-col">
					<label
						htmlFor="dev-plugins-select-all"
						className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-fill-hover has-disabled:hover:bg-transparent"
					>
						<span className="min-w-0 flex-1 truncate font-medium text-sm">
							<Trans>Select all</Trans>
						</span>
						<span className="flex w-8 justify-center">
							<Checkbox
								id="dev-plugins-select-all"
								checked={isAllOn || (isSomeOn && "indeterminate")}
								disabled={!installed}
								onCheckedChange={(checked) => setAll(checked === true)}
							/>
						</span>
					</label>
					<div className="mt-1 flex max-h-[50vh] flex-col overflow-y-auto border-t pt-1">
						{row(
							"paradev",
							"superset",
							"Paradev",
							t({ message: "Start workspaces and coding agents" }),
							paradevAccess,
							setParadevAccess,
						)}
						{installed?.map((plugin) =>
							row(
								plugin.name,
								plugin.name,
								plugin.displayName,
								plugin.accounts[0] ?? null,
								plugins.includes(plugin.name),
								(isOn) =>
									setPlugins((current) =>
										isOn
											? [...current, plugin.name]
											: current.filter((name) => name !== plugin.name),
									),
								plugin.connection,
								<PluginLevelSelect
									appLabel={plugin.displayName}
									level={pluginLevels[plugin.name] ?? "ask"}
									onChange={(level) =>
										setPluginLevels((current) => ({
											...current,
											[plugin.name]: level,
										}))
									}
								/>,
							),
						)}
						{!installed && (
							<div className="flex items-center gap-2 px-2 py-3 text-muted-foreground text-sm">
								{hasLoadError ? (
									<>
										<Trans>Couldn't load your plugins.</Trans>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											onClick={onRetryLoad}
										>
											<Trans>Try again</Trans>
										</Button>
									</>
								) : (
									<>
										<SpinningIcon
											icon={LuLoader}
											className="size-4 animate-spin"
										/>
										<Trans>Loading…</Trans>
									</>
								)}
							</div>
						)}
					</div>
				</div>
				<div className="flex items-center justify-between gap-3">
					<Button
						type="button"
						variant="ghost"
						className="text-muted-foreground"
						onClick={onGetMorePlugins}
					>
						<Trans>Get more plugins</Trans>
					</Button>
					<Button disabled={isBusy} onClick={() => void save()}>
						<Trans>Save</Trans>
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
