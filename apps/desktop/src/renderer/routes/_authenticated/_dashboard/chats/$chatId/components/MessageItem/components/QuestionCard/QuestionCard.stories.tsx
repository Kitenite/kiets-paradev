import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Question } from "@superset/chats-core";
import { expect, fn, userEvent, within } from "storybook/test";
import { CHAT_ID, chatState, FORM, question } from "./fixtures";
import { QuestionCard } from "./QuestionCard";

const withQuestion = (q: Question, meId?: string) => ({
	question: q,
	state: chatState(q, meId),
});

const meta = {
	component: QuestionCard,
	decorators: [
		(Story) => (
			<div className="w-[480px] rounded-xl bg-muted p-4">
				<Story />
			</div>
		),
	],
	args: {
		chatId: CHAT_ID,
		...withQuestion(question()),
		onAnswer: fn(),
		onAnswerForm: fn(),
		onSkip: fn(),
	},
} satisfies Meta<typeof QuestionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Select: Story = {
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: /Thai/ })).toHaveAttribute(
			"aria-keyshortcuts",
			"2",
		);
		await userEvent.keyboard("2");
		await expect(args.onAnswer).toHaveBeenCalledWith(
			"q-cuisine",
			"Thai",
			false,
		);
	},
};

export const NumberKeysIgnoredWhileTyping: Story = {
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "Other…" }));
		await userEvent.keyboard("1");
		await expect(canvas.getByRole("textbox")).toHaveValue("1");
		await expect(args.onAnswer).not.toHaveBeenCalled();
	},
};

export const Confirm: Story = {
	args: withQuestion(
		question({
			kind: "confirm",
			title: "Send the booking email to Trattoria Roma?",
			body: "Table for 8 on Friday at 7 pm.",
			options: [],
			allowOther: false,
		}),
	),
};

export const Skip: Story = {
	play: async ({ args, canvasElement }) => {
		await userEvent.click(
			within(canvasElement).getByRole("button", { name: "Skip" }),
		);
		await expect(args.onSkip).toHaveBeenCalledWith("q-cuisine");
	},
};

export const AfterTheWait: Story = {
	args: withQuestion(question({ turnWaiting: false })),
};

export const FormWithProblem: Story = {
	args: withQuestion(FORM),
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement);
		const send = canvas.getByRole("button", { name: "Send answers" });
		await expect(send).toBeDisabled();
		await expect(send).toHaveAccessibleDescription("Answer “Dates”");
		await userEvent.keyboard("1");
		await expect(send).toHaveAccessibleDescription("Answer “Budget”");
		await userEvent.keyboard("4");
		await expect(send).toBeEnabled();
		await userEvent.click(send);
		await expect(args.onAnswerForm).toHaveBeenCalledWith("q-trip", [
			{ picked: ["Oct 3–5"], typed: null },
			{ picked: ["Up to $600"], typed: null },
		]);
	},
};

export const WaitingForSomeoneElse: Story = {
	args: withQuestion(question({ forUserId: "user-bob" })),
};

export const Answered: Story = {
	args: withQuestion(
		question({
			status: "answered",
			answer: "Thai",
			answeredBy: "user-alice",
			answeredAt: "2026-10-12T09:02:00.000Z",
		}),
	),
};

export const AnsweredUnfolded: Story = {
	args: withQuestion({
		...FORM,
		status: "answered",
		answer: "Dates: Oct 3–5\nBudget: Up to $600",
		answers: [
			{ picked: ["Oct 3–5"], typed: null },
			{ picked: ["Up to $600"], typed: null },
		],
		answeredBy: "user-bob",
	}),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { expanded: false }));
		await expect(canvas.getByText("Up to $600")).toBeVisible();
	},
};

export const Skipped: Story = {
	args: withQuestion(
		question({
			status: "answered",
			answer: "skipped",
			typed: true,
			skipped: true,
			answeredBy: "user-alice",
		}),
	),
	play: async ({ canvasElement }) => {
		await expect(
			within(canvasElement).getByRole("button", { expanded: false }),
		).toHaveTextContent("You skipped it");
	},
};

export const Expired: Story = {
	args: withQuestion(question({ status: "expired", turnWaiting: false })),
};

export const ExpiredAnsweredLate: Story = {
	args: withQuestion(
		question({
			status: "expired",
			turnWaiting: false,
			answer: "Japanese",
			answeredBy: "user-bob",
		}),
	),
};

export const Cancelled: Story = {
	args: withQuestion(question({ status: "cancelled", turnWaiting: false })),
};
