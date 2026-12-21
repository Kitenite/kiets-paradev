import { describe, expect, test } from "bun:test";
import { numberKeyIndex } from "./numberKeyIndex";

const press = (key: string, fields: Record<string, unknown> = {}) => ({
	key,
	altKey: false,
	ctrlKey: false,
	metaKey: false,
	shiftKey: false,
	repeat: false,
	defaultPrevented: false,
	target: { tagName: "BUTTON", closest: () => null } as unknown as EventTarget,
	...fields,
});

describe("numberKeyIndex", () => {
	test("a plain number key picks the option at that place", () => {
		expect(numberKeyIndex(press("1"), 3)).toBe(0);
		expect(numberKeyIndex(press("3"), 3)).toBe(2);
	});

	test("a number past the options, zero or a letter picks nothing", () => {
		expect(numberKeyIndex(press("4"), 3)).toBeNull();
		expect(numberKeyIndex(press("0"), 3)).toBeNull();
		expect(numberKeyIndex(press("a"), 3)).toBeNull();
	});

	test("a modifier, a held key or a handled event picks nothing", () => {
		expect(numberKeyIndex(press("1", { metaKey: true }), 3)).toBeNull();
		expect(numberKeyIndex(press("1", { ctrlKey: true }), 3)).toBeNull();
		expect(numberKeyIndex(press("1", { repeat: true }), 3)).toBeNull();
		expect(
			numberKeyIndex(press("1", { defaultPrevented: true }), 3),
		).toBeNull();
	});

	test("typing in a field or pressing inside a dialog picks nothing", () => {
		const input = { tagName: "INPUT", closest: () => null };
		const editor = { tagName: "DIV", isContentEditable: true };
		const inDialog = { tagName: "BUTTON", closest: () => ({}) };
		expect(numberKeyIndex(press("1", { target: input }), 3)).toBeNull();
		expect(numberKeyIndex(press("1", { target: editor }), 3)).toBeNull();
		expect(numberKeyIndex(press("1", { target: inDialog }), 3)).toBeNull();
	});
});
