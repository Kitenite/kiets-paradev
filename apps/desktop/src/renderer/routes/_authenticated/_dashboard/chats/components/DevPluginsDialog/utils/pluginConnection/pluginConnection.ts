export type PluginConnection = "connected" | "not_connected" | "reconnect";

interface ConnectionRow {
	connector: string;
	ownerKind: string;
	needsReauth: boolean;
}

/**
 * Whether a Dev can reach a plugin's account. A Dev acts with its owner's own
 * connection, so an organization's connection does not count. Null for a
 * plugin with no account to connect, or before the connections load.
 */
export function pluginConnection(
	connector: string | null,
	rows: readonly ConnectionRow[] | undefined,
): PluginConnection | null {
	if (!connector || !rows) return null;
	const own = rows.filter(
		(row) => row.connector === connector && row.ownerKind !== "org",
	);
	if (own.some((row) => !row.needsReauth)) return "connected";
	return own.length > 0 ? "reconnect" : "not_connected";
}
