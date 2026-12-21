import { describe, expect, test } from "bun:test";
import { pluginConnection } from "./pluginConnection";

const row = (
	ownerKind: string,
	needsReauth: boolean,
	connector = "google",
) => ({
	connector,
	ownerKind,
	needsReauth,
});

describe("pluginConnection", () => {
	test("one healthy connection of the owner's is enough", () => {
		expect(
			pluginConnection("google", [row("user", true), row("user", false)]),
		).toBe("connected");
	});

	test("asks to reconnect when every own connection expired", () => {
		expect(pluginConnection("google", [row("user", true)])).toBe("reconnect");
	});

	test("an organization's or another connector's connection does not count", () => {
		expect(
			pluginConnection("google", [
				row("org", false),
				row("user", false, "slack"),
			]),
		).toBe("not_connected");
	});

	test("says nothing for a plugin without an account, or before loading", () => {
		expect(pluginConnection(null, [])).toBeNull();
		expect(pluginConnection("google", undefined)).toBeNull();
	});
});
