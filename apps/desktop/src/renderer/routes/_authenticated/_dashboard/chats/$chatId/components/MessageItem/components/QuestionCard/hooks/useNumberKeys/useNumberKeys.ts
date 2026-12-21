import { useEffect, useRef } from "react";
import { numberKeyIndex } from "../../utils/numberKeyIndex";

/** While `isEnabled`, a plain 1–9 key press anywhere outside a field calls `onPick` with the option's index. */
export function useNumberKeys({
	isEnabled,
	count,
	onPick,
}: {
	isEnabled: boolean;
	count: number;
	onPick: (index: number) => void;
}) {
	const pick = useRef(onPick);
	pick.current = onPick;

	useEffect(() => {
		if (!isEnabled || count === 0) return;
		const onKeyDown = (event: KeyboardEvent) => {
			const index = numberKeyIndex(event, count);
			if (index === null) return;
			event.preventDefault();
			pick.current(index);
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isEnabled, count]);
}
