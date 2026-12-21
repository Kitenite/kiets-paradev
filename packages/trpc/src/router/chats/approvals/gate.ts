import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import { db } from "@superset/db/client";
import { chatsAgents, users } from "@superset/db/schema";
import { eq } from "drizzle-orm";
import type { ToolGate } from "../../plugins/proxy";
import { taggedErrorResult } from "../../plugins/proxy/tool-outcome";
import type { AppCaller } from "../turns/app-access";
import { toUser } from "../views";
import {
	type ApprovalOptions,
	appTitle,
	awaitApproval,
	requestApproval,
} from "./approvals";
import { decideCall, levelFor, offersTool, toolKind } from "./policy";

const refused = (text: string, code: string): CallToolResult =>
	taggedErrorResult(text, "tool", code);

/**
 * A Dev's access to one of its owner's plugins: reads run, and each write
 * follows the plugin's level for that Dev. `ask` posts the call in the chat
 * and holds it until the owner answers.
 */
export async function devToolGate(
	caller: AppCaller,
	options: ApprovalOptions = {},
): Promise<ToolGate> {
	const [row] = await db
		.select({
			levels: chatsAgents.pluginLevels,
			ownerName: users.name,
			ownerEmail: users.email,
		})
		.from(chatsAgents)
		.leftJoin(users, eq(users.id, chatsAgents.ownerUserId))
		.where(eq(chatsAgents.id, caller.agentId));
	const level = levelFor(row?.levels, caller.app);
	const app = appTitle(caller.app);
	const owner =
		row?.ownerEmail != null
			? toUser({
					id: caller.ownerUserId,
					email: row.ownerEmail,
					name: row.ownerName ?? "",
				}).displayName
			: "your owner";
	return {
		offer: (tools: Tool[]) => tools.filter((tool) => offersTool(level, tool)),
		async hold(call, signal) {
			const decision = decideCall(level, toolKind(call.tool));
			if (decision === "run") return null;
			if (decision === "refuse") {
				return refused(
					`${owner} doesn't let you change anything in ${app}; you can only read there. Say so in your reply; they can change it in your apps.`,
					"write_not_allowed",
				);
			}
			const approval = await requestApproval(
				caller,
				{
					tool: call.name,
					title: call.tool?.title ?? call.tool?.annotations?.title ?? null,
					arguments: call.arguments,
				},
				options,
			);
			const settled = await awaitApproval(approval, signal, options);
			if (settled.status === "approved") return null;
			if (settled.status === "denied") {
				return refused(
					`${owner} denied this ${app} call, so it did not run. Don't try it again unless they ask.`,
					"approval_denied",
				);
			}
			return refused(
				`${owner} didn't answer in time, so this ${app} call did not run. Say in your reply what you wanted to do; they can ask you again.`,
				"approval_expired",
			);
		},
	};
}
