import { Trans, useLingui } from "@lingui/react/macro";
import {
	answeredSummary,
	type ChatState,
	emptyFormAnswers,
	formAnswerLines,
	type Question,
	type QuestionPartAnswer,
	questionCardState,
	questionsAwaiting,
} from "@superset/chats-core";
import { formatDateTime } from "@superset/i18n/format";
import { Button } from "@superset/ui/button";
import { cn } from "@superset/ui/utils";
import { useState } from "react";
import {
	LuChevronRight,
	LuCircleCheck,
	LuCircleSlash,
	LuClock,
	LuHourglass,
	LuMessageCircleQuestion,
	LuReply,
	LuSkipForward,
} from "react-icons/lu";
import { QuestionAnswerForm } from "./components/QuestionAnswerForm";
import { QuestionFormAnswer } from "./components/QuestionFormAnswer";

interface QuestionCardProps {
	state: ChatState;
	chatId: string;
	question: Question;
	onAnswer: (questionId: string, answer: string, typed: boolean) => void;
	onAnswerForm: (questionId: string, answers: QuestionPartAnswer[]) => void;
	onSkip: (questionId: string) => void;
}

const CLOCK: Intl.DateTimeFormatOptions = {
	hour: "numeric",
	minute: "2-digit",
};

/**
 * A Dev's question in the thread: the options to answer it with while it is
 * open for the reader, who it waits on for everyone else, then, answered,
 * one slim line that opens to the whole card and folds back.
 */
export function QuestionCard({
	state,
	chatId,
	question,
	onAnswer,
	onAnswerForm,
	onSkip,
}: QuestionCardProps) {
	const { t } = useLingui();
	const card = questionCardState(state, chatId, question);
	const [draft, setDraft] = useState(() =>
		emptyFormAnswers(question.parts ?? []),
	);
	const [isUnfolded, setUnfolded] = useState(false);
	const isLatestAsk =
		card.kind === "ask" &&
		questionsAwaiting(state, chatId).at(-1)?.question?.id === question.id;
	const devName =
		(question.devId && state.devs[question.devId]?.name) ||
		t({ message: "The Dev" });
	const until = formatDateTime(new Date(question.expiresAt), CLOCK);
	const audience = !question.forUserId
		? t({ message: "Asking anyone here" })
		: question.forUserId === state.meId
			? t({ message: "Asking you" })
			: t({
					message: `Asking ${state.members[question.forUserId]?.name ?? "someone"}`,
				});
	const controls = (isReadOnly?: boolean) =>
		question.kind === "form" ? (
			<QuestionFormAnswer
				question={question}
				isReadOnly={isReadOnly}
				hasKeys={isLatestAsk}
				answers={draft}
				onChange={setDraft}
				onAnswer={(answers) => onAnswerForm(question.id, answers)}
			/>
		) : (
			<QuestionAnswerForm
				question={question}
				isReadOnly={isReadOnly}
				hasKeys={isLatestAsk}
				onAnswer={(answer, typed) => onAnswer(question.id, answer, typed)}
			/>
		);
	const isSeveral =
		question.kind === "form" && (question.parts?.length ?? 0) > 1;
	const answerLines =
		isSeveral && !question.skipped ? formAnswerLines(question) : [];
	const SettledIcon = question.skipped ? LuSkipForward : LuCircleCheck;
	const settledIconClass = question.skipped
		? "text-muted-foreground"
		: "text-highlight";
	const answered = (line: string, canFold?: boolean) => (
		<div className="flex flex-col gap-1">
			{canFold ? (
				<button
					type="button"
					aria-expanded
					onClick={() => setUnfolded(false)}
					className="flex items-center gap-1.5 text-left text-sm"
				>
					<SettledIcon className={cn("size-3.5 shrink-0", settledIconClass)} />
					{line}
					<LuChevronRight className="size-3 shrink-0 rotate-90 opacity-60" />
				</button>
			) : (
				<span className="flex items-center gap-1.5 text-sm">
					<SettledIcon className={cn("size-3.5 shrink-0", settledIconClass)} />
					{line}
				</span>
			)}
			{answerLines.length > 0 && (
				<dl className="flex flex-col gap-1 pl-5 text-sm">
					{answerLines.map(({ header, answer }) => (
						<div key={header} className="flex gap-1.5">
							<dt className="shrink-0 text-muted-foreground">{header}</dt>
							<dd className="whitespace-pre-wrap">{answer}</dd>
						</div>
					))}
				</dl>
			)}
		</div>
	);

	if (card.kind === "answered" && !isUnfolded) {
		const { asked, line } = answeredSummary(state, question);
		return (
			<button
				type="button"
				aria-expanded={false}
				onClick={() => setUnfolded(true)}
				className="flex w-fit min-w-0 max-w-full items-center gap-1.5 rounded-md bg-muted/60 px-2 py-1 text-left text-sm hover:bg-muted"
			>
				<SettledIcon className={cn("size-3.5 shrink-0", settledIconClass)} />
				{asked && (
					<span className="min-w-0 shrink truncate font-medium">{asked}</span>
				)}
				<span
					className={cn(
						"min-w-0 shrink-[2] truncate",
						asked && "text-muted-foreground",
					)}
				>
					{asked ? `· ${line}` : line}
				</span>
				<LuChevronRight className="size-3 shrink-0 opacity-60" />
			</button>
		);
	}

	return (
		<div className="flex w-full max-w-md flex-col gap-3 py-1">
			<div className="flex flex-col gap-1">
				<span className="flex items-center gap-1.5 text-muted-foreground text-xs">
					<LuMessageCircleQuestion className="size-3.5 shrink-0" />
					{audience}
				</span>
				{!isSeveral && (
					<p
						className={cn(
							"whitespace-pre-wrap font-medium text-[15px] leading-snug",
							card.kind === "cancelled" && "text-muted-foreground",
						)}
					>
						{question.title}
					</p>
				)}
				{question.body && question.kind !== "form" && (
					<p className="whitespace-pre-wrap text-muted-foreground text-sm">
						{question.body}
					</p>
				)}
			</div>
			{card.kind === "ask" && (
				<>
					{controls()}
					<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
						<Button
							size="sm"
							variant="ghost"
							className="h-7 gap-1.5 px-2 text-muted-foreground"
							onClick={() => onSkip(question.id)}
						>
							<LuSkipForward className="size-3.5" />
							<Trans>Skip</Trans>
						</Button>
						<span className="flex items-center gap-1.5 text-muted-foreground text-xs">
							{question.turnWaiting === false ? (
								<>
									<LuReply className="size-3.5 shrink-0" />
									<Trans>Your answer will start a new reply</Trans>
								</>
							) : (
								<>
									<LuHourglass className="size-3.5 shrink-0" />
									<Trans>{devName} is waiting</Trans>
								</>
							)}
							<span aria-hidden>·</span>
							<Trans>Open until {until}</Trans>
						</span>
					</div>
				</>
			)}
			{card.kind === "waiting" && (
				<>
					{controls(true)}
					<span className="text-muted-foreground text-xs">
						{card.line} · <Trans>Open until {until}</Trans>
					</span>
				</>
			)}
			{card.kind === "answered" && answered(card.line, true)}
			{card.kind === "expired" && (
				<>
					<span className="flex w-fit items-center gap-1.5 rounded-md bg-warning/10 px-2 py-1 text-sm text-warning">
						<LuClock className="size-3.5 shrink-0" />
						{card.line}
					</span>
					{card.late && answered(card.late)}
					{card.canAnswer && controls()}
				</>
			)}
			{card.kind === "cancelled" && (
				<span className="flex w-fit items-center gap-1.5 rounded-md border border-border border-dashed px-2 py-1 text-muted-foreground text-sm">
					<LuCircleSlash className="size-3.5 shrink-0" />
					{card.line}
				</span>
			)}
		</div>
	);
}
