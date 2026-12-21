import type { ApiMessageDetails } from "@superset/chats-sync";
import { createContext, useContext } from "react";

/** What a connect card in a Dev chat can do once its owner set up a plugin. */
export interface DevConnect {
	/** Starts the Dev's next turn, so it goes on with the plugin's tools. */
	continueDev: (devId: string, displayName: string) => Promise<boolean>;
	turnOnPlugin: (devId: string, plugin: string) => Promise<boolean>;
	messageDetails: (messageId: string) => Promise<ApiMessageDetails>;
}

const DevConnectContext = createContext<DevConnect | null>(null);

export const DevConnectProvider = DevConnectContext.Provider;

/** Null where the chat is read without a way to act on it. */
export const useDevConnect = () => useContext(DevConnectContext);
