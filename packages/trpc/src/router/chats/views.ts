import {
	type AppApproval,
	describeDev,
	ownedByGroup,
	parseMentionTokens,
	quoteText,
	type ReplyQuote,
	renderMentions,
	type SharedFile,
	type TurnFailure,
} from "@superset/chats-core";
import type {
	ApiDev,
	ApiGroupDev,
	ApiMessage,
	ApiQuestion,
	ApiUser,
} from "@superset/chats-sync";
import { db } from "@superset/db/client";
import {
	chatsAgents,
	type chatsAppApprovals,
	type chatsGroupAgents,
	chatsMessages,
	chatsQuestions,
	chatsTurns,
	files,
	tasks,
	users,
} from "@superset/db/schema";
import { and, eq, inArray, isNotNull } from "drizzle-orm";

type UserRow = Pick<typeof users.$inferSelect, "id" | "email" | "name">;
type AgentRow = typeof chatsAgents.$inferSelect;
type MessageRow = typeof chatsMessages.$inferSelect;
type FileRow = typeof files.$inferSelect;
type QuestionRow = typeof chatsQuestions.$inferSelect;
type ApprovalRow = typeof chatsAppApprovals.$inferSelect;

export const toUser = (user: UserRow): ApiUser => ({
	id: user.id,
	email: user.email,
	name: user.name,
	displayName: user.name || (user.email.split("@")[0] ?? user.email),
});

export function agentView(
	agent: AgentRow,
	reader: { owner: boolean; ownerName?: string | null },
): ApiDev {
	return {
		id: agent.id,
		kind: agent.kind,
		name: agent.name,
		color: agent.color,
		look: agent.look,
		ownerUserId: agent.ownerUserId,
		groupId: agent.groupId,
		status: agent.status,
		createdAt: agent.createdAt.toISOString(),
		description: describeDev(agent, agent.description, {
			isOwner: reader.owner,
			ownerName: reader.ownerName ?? null,
		}),
		listing:
			agent.listingSlug && agent.listingVersion
				? { slug: agent.listingSlug, version: agent.listingVersion }
				: null,
		...(reader.owner || ownedByGroup(agent)
			? { descriptionText: agent.description }
			: {}),
		...(reader.owner && agent.ownerUserId
			? {
					paradevAccess: agent.paradevAccess,
					plugins: agent.plugins,
					pluginLevels: agent.pluginLevels,
				}
			: {}),
	};
}

export const toGroupAgent = (
	link: typeof chatsGroupAgents.$inferSelect,
): ApiGroupDev => ({
	groupId: link.groupId,
	devId: link.agentId,
	addedBy: link.addedBy,
});

export const toApproval = (approval: ApprovalRow): AppApproval => ({
	id: approval.id,
	app: approval.app,
	tool: approval.tool,
	toolTitle: approval.toolTitle,
	arguments: approval.arguments,
	status: approval.status,
	always: approval.always,
	ownerUserId: approval.ownerUserId,
	decidedBy: approval.decidedBy,
	decidedAt: approval.decidedAt?.toISOString() ?? null,
	expiresAt: approval.expiresAt.toISOString(),
});

/** A skip is stored as an empty list of answers, which no real answer has. */
export const isSkipped = (question: QuestionRow) =>
	question.answers?.length === 0;

/** The answer text of a skipped question, for the Dev and for clients that predate `skipped`. */
export const SKIPPED_ANSWER = "skipped";

export const toQuestion = (
	question: QuestionRow,
	approval?: ApprovalRow | null,
): ApiQuestion => ({
	id: question.id,
	devId: question.agentId,
	taskId: question.taskId,
	kind: question.kind,
	title: question.title,
	body: question.body,
	options: question.options,
	parts: question.parts,
	allowOther: question.allowOther,
	placeholder: question.placeholder,
	forUserId: question.forUserId,
	status: question.status,
	answer: question.answer,
	answers: isSkipped(question) ? null : question.answers,
	typed: question.typed,
	answeredBy: question.answeredBy,
	answeredAt: question.answeredAt?.toISOString() ?? null,
	expiresAt: question.expiresAt.toISOString(),
	...(approval ? { approval: toApproval(approval) } : {}),
	turnWaiting: question.turnWaiting,
	...(isSkipped(question) ? { skipped: true } : {}),
});

const toSharedFile = (message: MessageRow, file: FileRow): SharedFile => ({
	id: file.id,
	chatId: message.groupId,
	name: file.name,
	title: "",
	mime: file.contentType,
	size: file.sizeBytes,
	sharedBy: message.authorAgentId
		? { kind: "dev", id: message.authorAgentId }
		: message.authorId
			? { kind: "user", id: message.authorId }
			: null,
	preview: "",
	createdAt: file.createdAt.toISOString(),
});

/** The file each message shares, by the file's id. */
export async function sharedFiles(
	rows: Pick<MessageRow, "fileId">[],
): Promise<Map<string, FileRow>> {
	const ids = rows.flatMap((row) => (row.fileId ? [row.fileId] : []));
	if (ids.length === 0) return new Map();
	const found = await db.select().from(files).where(inArray(files.id, ids));
	return new Map(found.map((file) => [file.id, file]));
}

/** The failed turn each note names, by the note's turn id. Only a note (no author) about an ended turn with an error. */
export async function turnFailures(
	rows: Pick<MessageRow, "authorId" | "authorAgentId" | "turnId">[],
): Promise<Map<string, TurnFailure>> {
	const ids = rows.flatMap((row) =>
		row.turnId && !row.authorId && !row.authorAgentId ? [row.turnId] : [],
	);
	if (ids.length === 0) return new Map();
	const failed = await db
		.select({
			id: chatsTurns.id,
			agentId: chatsTurns.agentId,
			error: chatsTurns.error,
			messageId: chatsTurns.messageId,
			parentTurnId: chatsTurns.parentTurnId,
		})
		.from(chatsTurns)
		.where(and(inArray(chatsTurns.id, ids), isNotNull(chatsTurns.error)));
	return new Map(
		failed.map((turn) => [
			turn.id,
			{
				devId: turn.agentId,
				turnId: turn.id,
				error: turn.error ?? "",
				canRetry: turn.messageId !== null && turn.parentTurnId === null,
			},
		]),
	);
}

export const toMessage = (
	message: MessageRow,
	question?: QuestionRow | null,
	quote?: ReplyQuote,
	file?: FileRow,
	failure?: TurnFailure,
	approval?: ApprovalRow | null,
): ApiMessage => ({
	id: message.id,
	groupId: message.groupId,
	authorId: message.authorId,
	authorDevId: message.authorAgentId,
	text: message.text,
	taskId: message.taskId,
	turnId: message.turnId,
	...(question ? { question: toQuestion(question, approval) } : {}),
	...(failure ? { failure } : {}),
	...(message.replyToId ? { replyTo: quote ?? null } : {}),
	...(file ? { file: toSharedFile(message, file) } : {}),
	...(message.editedAt ? { editedAt: message.editedAt.toISOString() } : {}),
	clientId: message.clientId,
	at: message.createdAt.toISOString(),
});

async function mentionNames(texts: string[]): Promise<Map<string, string>> {
	const refs = texts.flatMap(parseMentionTokens);
	const userIds = [
		...new Set(refs.flatMap((ref) => (ref.kind === "user" ? [ref.id] : []))),
	];
	const agentIds = [
		...new Set(refs.flatMap((ref) => (ref.kind === "dev" ? [ref.id] : []))),
	];
	const [people, agents] = await Promise.all([
		userIds.length
			? db
					.select({ id: users.id, email: users.email, name: users.name })
					.from(users)
					.where(inArray(users.id, userIds))
			: [],
		agentIds.length
			? db
					.select({ id: chatsAgents.id, name: chatsAgents.name })
					.from(chatsAgents)
					.where(inArray(chatsAgents.id, agentIds))
			: [],
	]);
	return new Map<string, string>([
		...people.map((user) => [user.id, toUser(user).displayName] as const),
		...agents.map((agent) => [agent.id, agent.name] as const),
	]);
}

/** The quote each replied-to message shows over its reply, by the original's id. */
export async function replyQuotes(
	ids: (string | null)[],
): Promise<Map<string, ReplyQuote>> {
	const wanted = [...new Set(ids.filter((id): id is string => !!id))];
	if (wanted.length === 0) return new Map();
	const rows = await db
		.select({
			message: chatsMessages,
			userId: users.id,
			userEmail: users.email,
			userName: users.name,
			agent: chatsAgents.name,
			task: tasks.title,
			question: chatsQuestions.title,
			file: files.name,
		})
		.from(chatsMessages)
		.leftJoin(users, eq(users.id, chatsMessages.authorId))
		.leftJoin(chatsAgents, eq(chatsAgents.id, chatsMessages.authorAgentId))
		.leftJoin(tasks, eq(tasks.id, chatsMessages.taskId))
		.leftJoin(chatsQuestions, eq(chatsQuestions.id, chatsMessages.questionId))
		.leftJoin(files, eq(files.id, chatsMessages.fileId))
		.where(inArray(chatsMessages.id, wanted));
	const names = await mentionNames(rows.map((row) => row.message.text));
	return new Map(
		rows.map(({ message, ...row }) => [
			message.id,
			{
				id: message.id,
				authorName:
					row.agent ??
					(row.userId && row.userEmail !== null
						? toUser({
								id: row.userId,
								email: row.userEmail,
								name: row.userName ?? "",
							}).displayName
						: ""),
				authorKind: message.authorAgentId
					? "dev"
					: message.authorId
						? "person"
						: "note",
				authorId: message.authorAgentId ?? message.authorId,
				text: quoteText({
					text: renderMentions(
						message.text,
						(ref) => names.get(ref.id) ?? "someone",
					),
					taskTitle: row.task,
					appName: null,
					questionTitle: row.question,
					fileName: row.file,
				}),
			} satisfies ReplyQuote,
		]),
	);
}

export async function messageView(message: MessageRow): Promise<ApiMessage> {
	const quote = message.replyToId
		? (await replyQuotes([message.replyToId])).get(message.replyToId)
		: undefined;
	const [files, failures] = await Promise.all([
		sharedFiles([message]),
		turnFailures([message]),
	]);
	return toMessage(
		message,
		null,
		quote,
		files.get(message.fileId ?? ""),
		failures.get(message.turnId ?? ""),
	);
}
