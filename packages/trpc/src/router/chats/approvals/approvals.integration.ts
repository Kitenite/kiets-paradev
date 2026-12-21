import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";

const published: { type: string; question?: { approval?: unknown } }[] = [];
mock.module("../publish", () => ({
	publishChats: (_channel: string, event: (typeof published)[number]) =>
		published.push(event),
}));

const { db } = await import("@superset/db/client");
const {
	chatsAgents,
	chatsAppApprovals,
	chatsGroups,
	chatsMessages,
	chatsQuestions,
	chatsTurns,
	organizations,
	users,
} = await import("@superset/db/schema");
const { and, eq } = await import("drizzle-orm");
const { buildPluginServer } = await import("../../plugins/proxy/plugin-server");
const { answerApproval } = await import("./approvals");
const { devToolGate } = await import("./gate");

type AppCaller = import("../turns/app-access").AppCaller;
type PluginTarget = import("../../plugins/proxy/resolve-target").PluginTarget;

const ORG = crypto.randomUUID();
const OWNER = crypto.randomUUID();
const OTHER = crypto.randomUUID();
const GROUP = crypto.randomUUID();
const AGENT = crypto.randomUUID();
const TURN = crypto.randomUUID();
const suffix = Date.now();

const SEND: Tool = {
	name: "send_email",
	inputSchema: { type: "object", properties: { to: { type: "string" } } },
};
const SEARCH: Tool = {
	name: "search",
	inputSchema: { type: "object", properties: {} },
	annotations: { readOnlyHint: true },
};

const ran: { name: string; args: Record<string, unknown> }[] = [];

const target: PluginTarget = {
	kind: "first-party",
	plugin: "gmail",
	marketplace: "superset",
	version: "1.0.0",
	connectionId: "conn-1",
	secrets: { accessToken: "token", refreshToken: null, config: {} } as never,
	build: {
		getTools: () => [SEND, SEARCH],
		credential: () => "token",
		callTool: async (name, args) => {
			ran.push({ name, args });
			return { content: [{ type: "text", text: `${name} ran` }] };
		},
	},
};

const caller: AppCaller = {
	agentId: AGENT,
	organizationId: ORG,
	ownerUserId: OWNER,
	askedByUserId: OTHER,
	groupId: GROUP,
	turnId: TURN,
	app: "gmail",
};

async function client(timeoutMs = 5_000) {
	const server = await buildPluginServer(target, {
		gate: await devToolGate(caller, { pollMs: 5, timeoutMs }),
	});
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	await server.connect(serverSide);
	const mcp = new Client({ name: "dev", version: "1.0.0" });
	await mcp.connect(clientSide);
	return mcp;
}

const resultText = (result: unknown) =>
	(result as CallToolResult).content
		.map((part) => (part.type === "text" ? part.text : ""))
		.join("");

async function pendingApproval() {
	for (let tries = 0; tries < 400; tries++) {
		const [pending] = await db
			.select()
			.from(chatsAppApprovals)
			.where(
				and(
					eq(chatsAppApprovals.agentId, AGENT),
					eq(chatsAppApprovals.status, "pending"),
				),
			);
		if (pending) return pending;
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
	throw new Error("no approval was posted");
}

async function setLevel(level: "always" | "ask" | "never") {
	await db
		.update(chatsAgents)
		.set({ pluginLevels: { gmail: level } })
		.where(eq(chatsAgents.id, AGENT));
}

beforeAll(async () => {
	await db
		.insert(organizations)
		.values({ id: ORG, name: "Approvals", slug: `approvals-${suffix}` });
	await db.insert(users).values([
		{
			id: OWNER,
			name: "Owner",
			email: `approvals-owner-${suffix}@example.com`,
		},
		{
			id: OTHER,
			name: "Other",
			email: `approvals-other-${suffix}@example.com`,
		},
	]);
	await db
		.insert(chatsGroups)
		.values({ id: GROUP, organizationId: ORG, kind: "group", title: "Team" });
	await db.insert(chatsAgents).values({
		id: AGENT,
		organizationId: ORG,
		kind: "personal",
		name: "Pip",
		color: "#F2B23E",
		ownerUserId: OWNER,
		plugins: ["gmail"],
	});
	await db
		.insert(chatsTurns)
		.values({ id: TURN, agentId: AGENT, groupId: GROUP, status: "running" });
});

afterAll(async () => {
	await db.delete(chatsGroups).where(eq(chatsGroups.id, GROUP));
	await db.delete(chatsAgents).where(eq(chatsAgents.id, AGENT));
	await db.delete(users).where(eq(users.id, OWNER));
	await db.delete(users).where(eq(users.id, OTHER));
	await db.delete(organizations).where(eq(organizations.id, ORG));
});

test("a read runs without asking", async () => {
	const mcp = await client();
	const result = await mcp.callTool({ name: "search", arguments: {} });
	expect(resultText(result)).toBe("search ran");
});

test("a write waits for the owner, then runs with its real arguments", async () => {
	const mcp = await client();
	const call = mcp.callTool({
		name: "send_email",
		arguments: { to: "sam@example.com" },
	});
	const approval = await pendingApproval();
	expect(approval).toMatchObject({
		tool: "send_email",
		arguments: { to: "sam@example.com" },
		ownerUserId: OWNER,
	});
	expect(ran).not.toContainEqual({
		name: "send_email",
		args: { to: "sam@example.com" },
	});

	await expect(
		answerApproval({ id: OTHER }, approval.id, "allow"),
	).rejects.toMatchObject({ status: 403 });
	await answerApproval({ id: OWNER }, approval.id, "allow");

	expect(resultText(await call)).toBe("send_email ran");
	expect(ran).toContainEqual({
		name: "send_email",
		args: { to: "sam@example.com" },
	});
	const [question] = await db
		.select()
		.from(chatsQuestions)
		.where(eq(chatsQuestions.id, approval.questionId ?? ""));
	expect(question).toMatchObject({
		kind: "confirm",
		forUserId: OWNER,
		status: "answered",
		answer: "yes",
	});
	const [message] = await db
		.select()
		.from(chatsMessages)
		.where(eq(chatsMessages.questionId, approval.questionId ?? ""));
	expect(message?.authorAgentId).toBe(AGENT);
	expect(published.map((event) => event.type)).toContain("question.answered");
	expect(published.at(-1)?.question?.approval).toMatchObject({
		status: "approved",
	});
});

test("a denied write is refused and does not run", async () => {
	const before = ran.length;
	const mcp = await client();
	const call = mcp.callTool({ name: "send_email", arguments: { to: "x" } });
	const approval = await pendingApproval();
	await answerApproval({ id: OWNER }, approval.id, "deny");
	const result = (await call) as CallToolResult;
	expect(result.isError).toBe(true);
	expect(resultText(result)).toContain("denied");
	expect(ran.length).toBe(before);
	await expect(
		answerApproval({ id: OWNER }, approval.id, "allow"),
	).rejects.toMatchObject({ status: 409 });
});

test("a write nobody answers in time expires and does not run", async () => {
	const before = ran.length;
	const mcp = await client(30);
	const result = (await mcp.callTool({
		name: "send_email",
		arguments: { to: "late" },
	})) as CallToolResult;
	expect(result.isError).toBe(true);
	expect(resultText(result)).toContain("didn't answer in time");
	expect(ran.length).toBe(before);
	const rows = await db
		.select({ status: chatsAppApprovals.status })
		.from(chatsAppApprovals)
		.where(eq(chatsAppApprovals.agentId, AGENT));
	expect(rows.map((row) => row.status)).toContain("expired");
});

test("always allow sets the level, and never hides and refuses writes", async () => {
	const mcp = await client();
	const call = mcp.callTool({ name: "send_email", arguments: { to: "a" } });
	await answerApproval({ id: OWNER }, (await pendingApproval()).id, "always");
	expect(resultText(await call)).toBe("send_email ran");
	const [agent] = await db
		.select({ levels: chatsAgents.pluginLevels })
		.from(chatsAgents)
		.where(eq(chatsAgents.id, AGENT));
	expect(agent?.levels).toEqual({ gmail: "always" });
	expect(
		resultText(
			await (await client()).callTool({
				name: "send_email",
				arguments: { to: "b" },
			}),
		),
	).toBe("send_email ran");

	await setLevel("never");
	const never = await client();
	expect((await never.listTools()).tools.map((tool) => tool.name)).toEqual([
		"search",
	]);
	const refused = (await never.callTool({
		name: "send_email",
		arguments: { to: "c" },
	})) as CallToolResult;
	expect(refused.isError).toBe(true);
	expect(resultText(refused)).toContain("you can only read");
});
