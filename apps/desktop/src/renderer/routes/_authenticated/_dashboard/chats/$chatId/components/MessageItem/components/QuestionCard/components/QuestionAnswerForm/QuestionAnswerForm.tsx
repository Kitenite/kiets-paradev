import { Trans, useLingui } from "@lingui/react/macro";
import type { Question } from "@superset/chats-core";
import { Button } from "@superset/ui/button";
import { Input } from "@superset/ui/input";
import { Kbd } from "@superset/ui/kbd";
import { useState } from "react";
import { LuSendHorizontal } from "react-icons/lu";
import { useNumberKeys } from "../../hooks/useNumberKeys";
import { MAX_NUMBER_KEYS } from "../../utils/numberKeyIndex";

interface QuestionAnswerFormProps {
	question: Question;
	/** Shows the choices without taking an answer: the question is for someone else. */
	isReadOnly?: boolean;
	/** Number keys pick the options, each shown with its key. */
	hasKeys?: boolean;
	onAnswer: (answer: string, typed: boolean) => void;
}

const CONFIRM_ANSWERS = ["yes", "no"];

/** The answers a question takes: its options (and "Other…" with a field), Yes / No, or a field. */
export function QuestionAnswerForm({
	question,
	isReadOnly,
	hasKeys = false,
	onAnswer,
}: QuestionAnswerFormProps) {
	const { t } = useLingui();
	const [isTyping, setTyping] = useState(question.kind === "input");
	const [text, setText] = useState("");
	const keyed =
		question.kind === "confirm"
			? CONFIRM_ANSWERS
			: question.kind === "select"
				? question.options.map((option) => option.label)
				: [];
	const isKeyed = hasKeys && !isReadOnly;
	useNumberKeys({
		isEnabled: isKeyed,
		count: keyed.length,
		onPick: (index) => {
			const answer = keyed[index];
			if (answer) onAnswer(answer, false);
		},
	});
	const keyOf = (index: number) =>
		isKeyed && index < MAX_NUMBER_KEYS ? (
			<Kbd aria-hidden className="ml-auto shrink-0">
				{index + 1}
			</Kbd>
		) : null;

	if (question.kind === "confirm") {
		return (
			<div className="flex gap-2">
				<Button
					size="sm"
					disabled={isReadOnly}
					className="min-w-16"
					aria-keyshortcuts={isKeyed ? "1" : undefined}
					onClick={() => onAnswer("yes", false)}
				>
					<Trans>Yes</Trans>
					{keyOf(0)}
				</Button>
				<Button
					size="sm"
					disabled={isReadOnly}
					variant="outline"
					className="min-w-16"
					aria-keyshortcuts={isKeyed ? "2" : undefined}
					onClick={() => onAnswer("no", false)}
				>
					<Trans>No</Trans>
					{keyOf(1)}
				</Button>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-1.5">
			{question.options.map((option, index) => (
				<Button
					key={option.label}
					variant="ghost"
					disabled={isReadOnly}
					aria-keyshortcuts={
						isKeyed && index < MAX_NUMBER_KEYS ? String(index + 1) : undefined
					}
					className="h-auto items-start justify-start gap-2 whitespace-normal rounded-lg bg-background/50 py-2 text-left hover:bg-background/80"
					onClick={() => onAnswer(option.label, false)}
				>
					<span className="flex flex-col gap-0.5">
						<span className="font-medium text-sm">{option.label}</span>
						{option.description && (
							<span className="text-muted-foreground text-xs">
								{option.description}
							</span>
						)}
					</span>
					{keyOf(index)}
				</Button>
			))}
			{question.allowOther && !isTyping && (
				<Button
					variant="ghost"
					disabled={isReadOnly}
					className="justify-start text-muted-foreground"
					onClick={() => setTyping(true)}
				>
					<Trans>Other…</Trans>
				</Button>
			)}
			{isTyping && !isReadOnly && (
				<form
					className="flex items-center gap-1.5"
					onSubmit={(event) => {
						event.preventDefault();
						if (text.trim()) onAnswer(text.trim(), true);
					}}
				>
					<Input
						autoFocus={question.kind !== "input"}
						value={text}
						maxLength={10_000}
						onChange={(event) => setText(event.target.value)}
						placeholder={question.placeholder || t({ message: "Your answer" })}
						aria-label={t({ message: "Your answer" })}
						className="text-sm"
					/>
					<Button
						type="submit"
						size="icon"
						aria-label={t({ message: "Send answer" })}
						disabled={!text.trim()}
						className="shrink-0"
					>
						<LuSendHorizontal className="size-4" />
					</Button>
				</form>
			)}
		</div>
	);
}
