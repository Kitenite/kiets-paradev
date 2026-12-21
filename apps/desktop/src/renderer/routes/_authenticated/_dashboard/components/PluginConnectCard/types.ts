import type { PluginConnectRequest } from "@superset/shared/plugins/connect-request";

export interface PluginConnectCall {
	server: string;
	request: PluginConnectRequest | null;
}

export interface PluginConnectContinuation {
	/** A turn is running or a prompt is on its way, so continuing now would collide. */
	blocked: boolean;
	/** Resolves false when the agent could not be continued. */
	continue: (displayName: string) => Promise<boolean>;
}

/** A Dev that must also have the plugin switched on before it can use it. */
export interface PluginConnectAgent {
	name: string;
	/** Null when the plugin cannot be matched to the agent's list. */
	hasPlugin: boolean | null;
	/** Resolves false when it was not switched on. */
	turnOn: (plugin: string) => Promise<boolean>;
}
