import type { AppApproval } from "@superset/chats-core";

export const SEND_EMAIL: AppApproval = {
	id: "8d0f2f1e-6c1b-4f53-9a3e-3c1f0d7b5a11",
	app: "gmail",
	tool: "send_email",
	toolTitle: null,
	arguments: {
		to: ["maya@acme.dev"],
		subject: "Notes from Thursday's planning call",
		body: "Hi Maya,\n\nHere are the three decisions we made and who owns each one.\n\nBest,\nPriya",
	},
	status: "pending",
	always: false,
	ownerUserId: "owner-1",
	decidedBy: null,
	decidedAt: null,
	expiresAt: "2026-12-21T16:44:00.000Z",
};
