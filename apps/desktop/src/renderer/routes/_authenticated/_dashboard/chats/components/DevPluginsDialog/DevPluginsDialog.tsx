import type { Dev, PluginLevel } from "@superset/chats-core";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ConnectConnectorDialog } from "renderer/components/ConnectorSection/components/ConnectConnectorDialog";
import { PluginIcon } from "renderer/components/PluginIcon";
import { cloudTrpc } from "renderer/lib/cloud-trpc";
import { DevPluginsDialogView } from "./components/DevPluginsDialogView";
import { pluginConnection } from "./utils/pluginConnection";

const POLL_MS = 5_000;

interface DevPluginsDialogProps {
	dev: Dev;
	onOpenChange: (open: boolean) => void;
	/** Resolves to whether it saved. */
	onSave: (patch: {
		paradevAccess: boolean;
		plugins: string[];
		pluginLevels: Record<string, PluginLevel>;
	}) => Promise<boolean>;
}

/**
 * What a Dev may use as its owner: Paradev itself and the owner's installed
 * plugins, each with a switch and whether its account is connected. Nothing
 * is on until the owner says so.
 */
export function DevPluginsDialog({
	dev,
	onOpenChange,
	onSave,
}: DevPluginsDialogProps) {
	const navigate = useNavigate();
	const [connecting, setConnecting] = useState<string | null>(null);
	const list = cloudTrpc.plugins.list.useQuery(
		{ includeOrganization: true },
		{ staleTime: 60_000 },
	);
	const organization = cloudTrpc.user.myOrganization.useQuery(undefined, {
		staleTime: Number.POSITIVE_INFINITY,
	});
	const organizationId = organization.data?.id ?? "";
	const status = cloudTrpc.connectors.status.useQuery(
		{ organizationId },
		{
			enabled: Boolean(organizationId),
			refetchInterval: POLL_MS,
			refetchOnWindowFocus: true,
			staleTime: 0,
		},
	);
	const installed = list.data
		?.filter(
			(plugin) =>
				plugin.installed && plugin.enabled && plugin.name !== "superset",
		)
		.map((plugin) => ({
			name: plugin.name,
			displayName: plugin.displayName,
			accounts: plugin.accounts,
			connection: pluginConnection(plugin.connector, status.data),
		}));
	const connectingPlugin = list.data?.find(
		(plugin) => plugin.name === connecting,
	);
	return (
		<>
			<DevPluginsDialogView
				dev={dev}
				installed={installed}
				hasLoadError={list.isError}
				onRetryLoad={() => void list.refetch()}
				onConnect={setConnecting}
				onGetMorePlugins={() => {
					onOpenChange(false);
					void navigate({ to: "/plugins" });
				}}
				onOpenChange={onOpenChange}
				onSave={onSave}
			/>
			<ConnectConnectorDialog
				connectOnly
				icon={
					connecting ? (
						<PluginIcon className="size-10" pluginName={connecting} />
					) : undefined
				}
				onConnected={() => void status.refetch()}
				onOpenChange={(open) => !open && setConnecting(null)}
				plugin={connecting ?? undefined}
				slug={connectingPlugin?.connector ?? null}
			/>
		</>
	);
}
