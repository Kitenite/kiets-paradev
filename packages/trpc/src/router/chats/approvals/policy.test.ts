import { describe, expect, test } from "bun:test";
import { decideCall, levelFor, offersTool, toolKind } from "./policy";

describe("toolKind", () => {
	test("reads only when the server says read-only and not destructive", () => {
		expect(toolKind({ annotations: { readOnlyHint: true } })).toBe("read");
		expect(
			toolKind({ annotations: { readOnlyHint: true, destructiveHint: true } }),
		).toBe("write");
		expect(toolKind({ annotations: { readOnlyHint: false } })).toBe("write");
		expect(toolKind({ annotations: { destructiveHint: false } })).toBe("write");
		expect(toolKind({})).toBe("write");
		expect(toolKind(undefined)).toBe("write");
	});
});

describe("levels", () => {
	test("a plugin with no level, or an unknown one, asks", () => {
		expect(levelFor({}, "gmail")).toBe("ask");
		expect(levelFor(null, "gmail")).toBe("ask");
		expect(levelFor({ gmail: "sometimes" as never }, "gmail")).toBe("ask");
		expect(levelFor({ gmail: "never", linear: "always" }, "linear")).toBe(
			"always",
		);
	});

	test("reads always run; writes follow the level", () => {
		for (const level of ["always", "ask", "never"] as const) {
			expect(decideCall(level, "read")).toBe("run");
		}
		expect(decideCall("always", "write")).toBe("run");
		expect(decideCall("ask", "write")).toBe("ask");
		expect(decideCall("never", "write")).toBe("refuse");
	});

	test("never hides only the tools that change things", () => {
		const read = { annotations: { readOnlyHint: true } };
		expect(offersTool("never", read)).toBe(true);
		expect(offersTool("never", {})).toBe(false);
		expect(offersTool("ask", {})).toBe(true);
	});
});
