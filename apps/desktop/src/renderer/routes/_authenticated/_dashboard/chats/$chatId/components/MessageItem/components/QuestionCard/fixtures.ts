import type { ChatState, Question } from "@superset/chats-core";

export const CHAT_ID = "chat-dinner";

export const question = (fields: Partial<Question> = {}): Question => ({
	id: "q-cuisine",
	devId: "dev-sol",
	taskId: null,
	kind: "select",
	title: "Which cuisine for Friday's team dinner?",
	body: "",
	options: [
		{ label: "Italian", description: "Trattoria Roma, 7 pm" },
		{ label: "Thai", description: "Baan Suan, spicy options" },
		{ label: "Japanese" },
	],
	allowOther: true,
	placeholder: "",
	forUserId: null,
	status: "open",
	answer: null,
	typed: false,
	answeredBy: null,
	answeredAt: null,
	expiresAt: "2026-10-12T09:10:00.000Z",
	turnWaiting: true,
	...fields,
});

export const FORM = question({
	id: "q-trip",
	kind: "form",
	title: "Dates · Budget",
	options: [],
	allowOther: false,
	parts: [
		{
			header: "Dates",
			title: "When should the offsite be?",
			options: [{ label: "Oct 3–5" }, { label: "Oct 10–12" }],
			allowOther: true,
			multiSelect: false,
		},
		{
			header: "Budget",
			title: "What can each person spend?",
			options: [{ label: "Up to $300" }, { label: "Up to $600" }],
			allowOther: false,
			multiSelect: false,
		},
	],
});

export function chatState(q: Question, meId = "user-alice"): ChatState {
	return {
		meId,
		members: {
			"user-alice": { id: "user-alice", name: "Alice" },
			"user-bob": { id: "user-bob", name: "Bob" },
		},
		devs: {
			"dev-sol": {
				id: "dev-sol",
				kind: "group",
				name: "Sol",
				color: "#2F6F6A",
				ownerId: null,
				description: "",
			},
		},
		chats: [
			{
				id: CHAT_ID,
				title: "Dinner",
				kind: "group",
				memberIds: ["user-alice", "user-bob"],
				ownerIds: ["user-alice"],
				devIds: ["dev-sol"],
			},
		],
		messages: [
			{
				id: "m-question",
				chatId: CHAT_ID,
				authorId: null,
				authorDevId: "dev-sol",
				text: q.title,
				at: "2026-10-12T09:00:00.000Z",
				question: q,
			},
		],
		tasks: [],
		apps: [],
	};
}
