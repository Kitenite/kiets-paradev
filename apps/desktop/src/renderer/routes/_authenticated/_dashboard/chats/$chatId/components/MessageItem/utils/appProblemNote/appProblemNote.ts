const LIST_SPLIT = /, and | and |, /;

/**
 * The apps a Dev's box could not open, from its note (packages/chats-runner
 * chat-ui `chatNote`, posted as "{Dev} says: …"). Null for any other note.
 */
export function appProblemNote(
	text: string,
): { devName: string; apps: string[] } | null {
	const match =
		/^(.+?) says: (.+?) couldn't be opened\. Reconnect (?:it|them) in Plugins, then ask again\.$/.exec(
			text,
		);
	if (!match?.[1] || !match[2]) return null;
	const apps =
		match[2] === "A connected app"
			? []
			: match[2].split(LIST_SPLIT).filter(Boolean);
	return { devName: match[1], apps };
}
