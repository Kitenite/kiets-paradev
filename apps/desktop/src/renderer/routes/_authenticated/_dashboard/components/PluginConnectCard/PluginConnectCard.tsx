import type { PluginConnectRequest } from "@superset/shared/plugins/connect-request";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { ConnectConnectorDialog } from "renderer/components/ConnectorSection/components/ConnectConnectorDialog";
import { useConnector } from "renderer/components/ConnectorSection/hooks/useConnector";
import { PluginIcon } from "renderer/components/PluginIcon";
import { usePluginCatalog } from "renderer/hooks/usePluginCatalog";
import { usePluginMutations } from "renderer/routes/_authenticated/_dashboard/hooks/usePluginMutations";
import {
	PluginConnectCardView,
	type PluginConnectPhase,
	type PluginConnectStep,
} from "./components/PluginConnectCardView";
import type {
	PluginConnectAgent,
	PluginConnectCall,
	PluginConnectContinuation,
} from "./types";
import { catalogPlugin } from "./utils/catalogPlugin";
import { inferConnectRequest } from "./utils/inferConnectRequest";
import { requestSatisfied } from "./utils/requestSatisfied";

const SETUP_REASONS = new Set<PluginConnectRequest["reason"]>([
	"not_installed",
	"disabled",
]);

interface PluginConnectCardProps {
	call: PluginConnectCall;
	fallback: ReactNode;
	/** Display names the chat already knows, for a plugin the catalog does not list. */
	knownPlugins?: readonly { name: string; displayName: string }[];
	/** Null where the chat cannot continue the agent from here. */
	continuation?: PluginConnectContinuation | null;
	agent?: PluginConnectAgent;
	/** Shows nothing when the plugin was usable from the start. */
	hideIfSatisfied?: boolean;
}

export function PluginConnectCard({
	call,
	fallback,
	knownPlugins = [],
	continuation = null,
	agent,
	hideIfSatisfied = false,
}: PluginConnectCardProps) {
	const { plugins: catalog, isLoading: catalogLoading } = usePluginCatalog();
	const pluginName = call.request?.plugin ?? call.server;
	const marketplace = call.request?.marketplace;
	const entry =
		(marketplace &&
			catalog.find(
				(plugin) =>
					plugin.name === pluginName && plugin.marketplace === marketplace,
			)) ||
		catalogPlugin(catalog, pluginName);
	const setup = Boolean(call.request && SETUP_REASONS.has(call.request.reason));
	const slug = call.request?.connector ?? entry?.connector ?? null;
	const { install } = usePluginMutations();
	const startedHere = useRef(false);
	const [started, setStartedStep] = useState<PluginConnectStep | null>(null);
	const setStarted = (next: PluginConnectStep | null) => {
		startedHere.current = next !== null;
		setStartedStep(next);
	};
	const [dialogOpen, setDialogOpen] = useState(false);
	const [continued, setContinued] = useState(false);
	const { connector, connections, isPending, openOAuth } = useConnector(
		slug ?? "",
	);
	const loaded = !catalogLoading && (!slug || !isPending);
	const connectorLabel =
		call.request?.connectorLabel ?? connector?.displayName ?? pluginName;
	const displayName =
		entry?.interface.displayName ??
		knownPlugins.find((plugin) => plugin.name === pluginName)?.displayName ??
		connectorLabel;

	const [inferred, setInferred] = useState<PluginConnectRequest | null>(null);
	const request = call.request ?? inferred;
	useEffect(() => {
		if (call.request || inferred || !loaded) return;
		if (slug) {
			setInferred(
				inferConnectRequest({
					plugin: entry?.name ?? pluginName,
					connector: slug,
					connectorLabel,
					connections,
				}),
			);
		} else if (agent && entry?.installed) {
			setInferred({
				plugin: entry.name,
				marketplace: entry.marketplace,
				connector: null,
				connectorLabel: displayName,
				connectUrl: null,
				reason: "not_connected",
				accounts: [],
			});
		}
	}, [
		call.request,
		inferred,
		slug,
		loaded,
		entry,
		agent,
		pluginName,
		connectorLabel,
		displayName,
		connections,
	]);

	const installed = !setup || Boolean(entry?.installed);
	const connected =
		!slug || (request ? requestSatisfied(request, connections) : false);
	const agentReady = !agent || agent.hasPlugin !== false;
	const satisfied = loaded && installed && connected && agentReady;
	const [initiallySatisfied, setInitiallySatisfied] = useState<boolean | null>(
		null,
	);
	useEffect(() => {
		if (loaded && request && initiallySatisfied === null) {
			setInitiallySatisfied(satisfied);
		}
	}, [loaded, request, satisfied, initiallySatisfied]);
	const becameSatisfied = satisfied && initiallySatisfied === false;

	let step: PluginConnectStep = "connect";
	if (!installed) {
		step = call.request?.reason === "disabled" ? "turn_on" : "install";
	} else if (connected && !agentReady) {
		step = "turn_on_agent";
	}

	const methods = connector?.methods ?? [];
	const [onlyMethod] = methods;
	const browserOnly =
		methods.length === 1 && onlyMethod && onlyMethod.type !== "api_key";

	const signIn = () => {
		if (browserOnly) openOAuth(onlyMethod.type, entry?.name ?? pluginName);
		else setDialogOpen(true);
	};

	const onConnect = async () => {
		setStarted(step);
		if (step === "turn_on_agent") {
			const done = await agent?.turnOn(pluginName).catch(() => false);
			if (!done) setStarted(null);
			return;
		}
		if (installed) {
			signIn();
			return;
		}
		const done = await install(pluginName, marketplace, {
			disabled: call.request?.reason === "disabled",
		}).catch(() => false);
		if (!done) {
			setStarted(null);
			return;
		}
		if (slug && !connected) {
			setStarted("connect");
			signIn();
		}
	};

	const onDialogOpenChange = (open: boolean) => {
		setDialogOpen(open);
		if (!open && !connected) setStarted(null);
	};

	const onContinue = useCallback(() => {
		if (!continuation) return;
		setContinued(true);
		void continuation.continue(displayName).then((done) => {
			if (!done) setContinued(false);
		});
	}, [continuation, displayName]);

	const canContinue =
		becameSatisfied && Boolean(continuation) && !continuation?.blocked;
	const autoContinued = useRef(false);
	useEffect(() => {
		if (!startedHere.current || !becameSatisfied || autoContinued.current) {
			return;
		}
		autoContinued.current = true;
		if (canContinue) onContinue();
	}, [becameSatisfied, canContinue, onContinue]);

	if (!request) {
		const willInfer = Boolean(slug) || Boolean(agent && entry?.installed);
		return !willInfer && !catalogLoading ? fallback : null;
	}
	if (initiallySatisfied === null) return null;
	if (initiallySatisfied && hideIfSatisfied) return null;

	let phase: PluginConnectPhase = "needed";
	if (continued) phase = "continued";
	else if (satisfied) phase = "connected";
	else if (started === step) phase = "waiting";

	return (
		<>
			<PluginConnectCardView
				agentName={agent?.name}
				canContinue={canContinue}
				displayName={displayName}
				onConnect={() => void onConnect()}
				onContinue={onContinue}
				phase={phase}
				request={request}
				step={step}
			/>
			{slug && (
				<ConnectConnectorDialog
					connectOnly
					icon={<PluginIcon className="size-10" pluginName={request.plugin} />}
					onOpenChange={onDialogOpenChange}
					slug={dialogOpen && !connected ? slug : null}
				/>
			)}
		</>
	);
}
