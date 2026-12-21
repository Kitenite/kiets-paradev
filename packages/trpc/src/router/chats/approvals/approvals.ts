import { db, dbWs } from "@superset/db/client";
import {
	chatsAgents,
	chatsAppApprovals,
	chatsMessages,
	chatsQuestions,
	users,
} from "@superset/db/schema";
import {
	chatsGroupChannel,
	chatsUserChannel,
} from "@superset/shared/chats-realtime";
import { and, eq, sql } from "drizzle-orm";
import { publishChats } from "../publish";
import type { AppCaller } from "../turns/app-access";
import { agentView, toMessage, toQuestion, toUser } from "../views";
import { APPROVAL_TIMEOUT_MS } from "./policy";

type ApprovalRow = typeof chatsAppApprovals.$inferSelect;
type QuestionRow = typeof chatsQuestions.$inferSelect;

export type ApprovalDecision = "allow" | "always" | "deny";

/** Why an answer was refused, with the status its caller hears. */
export class ApprovalError extends Error {
	constructor(
		readonly status: 403 | 404 | 409,
		readonly code: string,
		message: string,
	) {
		super(message);
	}
}

export interface ApprovalOptions {
	now?: () => Date;
	/** How long a call waits for its owner; lowered by tests. */
	timeoutMs?: number;
	/** How often the held request looks for an answer; lowered by tests. */
	pollMs?: number;
}

const POLL_MS = 1_000;
const BODY_LIMIT = 3_500;

const nowOf = (options: ApprovalOptions) => options.now?.() ?? new Date();

export const appTitle = (plugin: string) =>
	plugin
		.split(/[-_]/)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");

function argumentsText(args: Record<string, unknown>): string {
	const json = JSON.stringify(args, null, 2) ?? "{}";
	return json.length > BODY_LIMIT ? `${json.slice(0, BODY_LIMIT)}\n…` : json;
}

function publishSettled(
	type: "question.answered" | "question.closed",
	question: QuestionRow,
	approval: ApprovalRow,
) {
	publishChats(chatsGroupChannel(question.groupId), {
		type,
		groupId: question.groupId,
		question: toQuestion(question, approval),
	});
}

async function questionOf(approval: ApprovalRow) {
	if (!approval.questionId) return null;
	const [question] = await db
		.select()
		.from(chatsQuestions)
		.where(eq(chatsQuestions.id, approval.questionId));
	return question ?? null;
}

/**
 * Posts a held call in its chat: a yes/no question for the Dev's owner
 * (what an app without approval cards shows) and the approval it stands for.
 */
export async function requestApproval(
	caller: AppCaller,
	call: {
		tool: string;
		title?: string | null;
		arguments: Record<string, unknown>;
	},
	options: ApprovalOptions = {},
): Promise<ApprovalRow> {
	const [agent] = await db
		.select({ name: chatsAgents.name })
		.from(chatsAgents)
		.where(eq(chatsAgents.id, caller.agentId));
	const app = appTitle(caller.app);
	const title = `Allow ${agent?.name ?? "your Dev"} to use ${call.title || call.tool} in ${app}?`;
	const body = `It called \`${call.tool}\` with:\n\n\`\`\`json\n${argumentsText(call.arguments)}\n\`\`\`\n\nNothing runs until you answer.`;
	const expiresAt = new Date(
		nowOf(options).getTime() + (options.timeoutMs ?? APPROVAL_TIMEOUT_MS),
	);
	const { question, message, approval } = await dbWs.transaction(async (tx) => {
		const [question] = await tx
			.insert(chatsQuestions)
			.values({
				groupId: caller.groupId,
				agentId: caller.agentId,
				turnId: caller.turnId,
				kind: "confirm",
				title,
				body,
				forUserId: caller.ownerUserId,
				expiresAt,
			})
			.returning();
		if (!question) throw new Error("The approval's question was not stored");
		const [message] = await tx
			.insert(chatsMessages)
			.values({
				groupId: caller.groupId,
				authorAgentId: caller.agentId,
				turnId: caller.turnId,
				text: title,
				questionId: question.id,
			})
			.returning();
		if (!message) throw new Error("The approval's message was not stored");
		const [approval] = await tx
			.insert(chatsAppApprovals)
			.values({
				organizationId: caller.organizationId,
				groupId: caller.groupId,
				agentId: caller.agentId,
				ownerUserId: caller.ownerUserId,
				askedByUserId: caller.askedByUserId,
				turnId: caller.turnId,
				questionId: question.id,
				app: caller.app,
				tool: call.tool,
				toolTitle: call.title ?? null,
				arguments: call.arguments,
				expiresAt,
			})
			.returning();
		if (!approval) throw new Error("The approval was not stored");
		return { question, message, approval };
	});
	publishChats(chatsGroupChannel(caller.groupId), {
		type: "question.asked",
		message: toMessage(
			message,
			question,
			undefined,
			undefined,
			undefined,
			approval,
		),
	});
	return approval;
}

/** Marks a pending approval and its question expired; returns the approval as it now stands. */
export async function expireApproval(
	approval: ApprovalRow,
): Promise<ApprovalRow> {
	const [expired] = await db
		.update(chatsAppApprovals)
		.set({ status: "expired" })
		.where(
			and(
				eq(chatsAppApprovals.id, approval.id),
				eq(chatsAppApprovals.status, "pending"),
			),
		)
		.returning();
	if (!expired) {
		const [current] = await db
			.select()
			.from(chatsAppApprovals)
			.where(eq(chatsAppApprovals.id, approval.id));
		return current ?? approval;
	}
	if (expired.questionId) {
		const [closed] = await db
			.update(chatsQuestions)
			.set({ status: "expired" })
			.where(
				and(
					eq(chatsQuestions.id, expired.questionId),
					eq(chatsQuestions.status, "open"),
				),
			)
			.returning();
		const question = closed ?? (await questionOf(expired));
		if (question) publishSettled("question.closed", question, expired);
	}
	return expired;
}

const sleep = (ms: number, signal?: AbortSignal) =>
	new Promise<void>((resolve) => {
		const timer = setTimeout(done, ms);
		signal?.addEventListener("abort", done, { once: true });
		function done() {
			clearTimeout(timer);
			signal?.removeEventListener("abort", done);
			resolve();
		}
	});

/**
 * Holds the request until the owner answers. A request the box gave up on,
 * a question closed with its turn, or time running out, expires it.
 */
export async function awaitApproval(
	approval: ApprovalRow,
	signal?: AbortSignal,
	options: ApprovalOptions = {},
): Promise<ApprovalRow> {
	for (;;) {
		const [row] = await db
			.select({
				approval: chatsAppApprovals,
				questionStatus: chatsQuestions.status,
			})
			.from(chatsAppApprovals)
			.leftJoin(
				chatsQuestions,
				eq(chatsQuestions.id, chatsAppApprovals.questionId),
			)
			.where(eq(chatsAppApprovals.id, approval.id));
		if (!row) return { ...approval, status: "expired" };
		if (row.approval.status !== "pending") return row.approval;
		if (
			signal?.aborted ||
			row.questionStatus === "cancelled" ||
			nowOf(options) >= row.approval.expiresAt
		) {
			return expireApproval(row.approval);
		}
		await sleep(
			Math.min(
				options.pollMs ?? POLL_MS,
				Math.max(
					1,
					row.approval.expiresAt.getTime() - nowOf(options).getTime(),
				),
			),
			signal,
		);
	}
}

/**
 * The owner's answer. Only the Dev's owner may answer, once, before it
 * expires. "Always allow" also lets the Dev's writes in that plugin run from
 * now on. The held request reads the answer from its poll.
 */
export async function answerApproval(
	user: { id: string },
	approvalId: string,
	decision: ApprovalDecision,
	options: ApprovalOptions = {},
): Promise<{ approval: ApprovalRow; question: QuestionRow | null }> {
	const [found] = await db
		.select()
		.from(chatsAppApprovals)
		.where(eq(chatsAppApprovals.id, approvalId));
	if (!found) throw new ApprovalError(404, "not_found", "Approval not found");
	if (found.ownerUserId !== user.id) {
		const [owner] = await db
			.select()
			.from(users)
			.where(eq(users.id, found.ownerUserId));
		throw new ApprovalError(
			403,
			"forbidden",
			`Only ${owner ? toUser(owner).displayName : "the Dev's owner"} can answer this`,
		);
	}
	const current =
		found.status === "pending" && nowOf(options) >= found.expiresAt
			? await expireApproval(found)
			: found;
	if (current.status !== "pending") {
		throw new ApprovalError(
			409,
			"already_answered",
			current.status === "expired"
				? "This request expired"
				: "This request was already answered",
		);
	}
	const at = nowOf(options);
	const [answered] = await db
		.update(chatsAppApprovals)
		.set({
			status: decision === "deny" ? "denied" : "approved",
			always: decision === "always",
			decidedBy: user.id,
			decidedAt: at,
		})
		.where(
			and(
				eq(chatsAppApprovals.id, current.id),
				eq(chatsAppApprovals.status, "pending"),
			),
		)
		.returning();
	if (!answered) {
		throw new ApprovalError(
			409,
			"already_answered",
			"This request was already answered",
		);
	}
	if (decision === "always") await setPluginLevel(answered, "always");
	let question: QuestionRow | null = null;
	if (answered.questionId) {
		const [closed] = await db
			.update(chatsQuestions)
			.set({
				status: "answered",
				answer: decision === "deny" ? "no" : "yes",
				answeredBy: user.id,
				answeredAt: at,
			})
			.where(
				and(
					eq(chatsQuestions.id, answered.questionId),
					eq(chatsQuestions.status, "open"),
				),
			)
			.returning();
		question = closed ?? (await questionOf(answered));
		if (question) publishSettled("question.answered", question, answered);
	}
	return { approval: answered, question };
}

async function setPluginLevel(
	approval: ApprovalRow,
	level: "always" | "ask" | "never",
) {
	const [agent] = await db
		.update(chatsAgents)
		.set({
			pluginLevels: sql`${chatsAgents.pluginLevels} || ${JSON.stringify({ [approval.app]: level })}::jsonb`,
		})
		.where(eq(chatsAgents.id, approval.agentId))
		.returning();
	if (agent?.ownerUserId) {
		publishChats(chatsUserChannel(agent.ownerUserId), {
			type: "dev.updated",
			dev: agentView(agent, { owner: true }),
		});
	}
}

/** The approval a question stands for, if it is one. */
export async function approvalForQuestion(
	questionId: string,
): Promise<ApprovalRow | null> {
	const [approval] = await db
		.select()
		.from(chatsAppApprovals)
		.where(eq(chatsAppApprovals.questionId, questionId));
	return approval ?? null;
}
