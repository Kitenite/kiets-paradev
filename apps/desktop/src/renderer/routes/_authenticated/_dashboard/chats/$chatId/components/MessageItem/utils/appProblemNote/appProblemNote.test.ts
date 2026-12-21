import { describe, expect, test } from "bun:test";
import { appProblemNote } from "./appProblemNote";

describe("appProblemNote", () => {
	test("names the Dev and each app it could not open", () => {
		expect(
			appProblemNote(
				"Scout says: Linear, Gmail and Google Calendar couldn't be opened. Reconnect them in Plugins, then ask again.",
			),
		).toEqual({
			devName: "Scout",
			apps: ["Linear", "Gmail", "Google Calendar"],
		});
		expect(
			appProblemNote(
				"Scout says: A connected app couldn't be opened. Reconnect it in Plugins, then ask again.",
			),
		).toEqual({ devName: "Scout", apps: [] });
	});

	test("ignores every other note", () => {
		expect(appProblemNote("Scout says: Couldn't reach the site")).toBeNull();
		expect(appProblemNote("Scout couldn't reply: it timed out")).toBeNull();
	});
});
