import { describe, expect, it } from "vitest";
import { dragged, lastStep, withEnd, withStart } from "./clip";

const range = { start: 2, end: 6 };
const duration = 10.016;

describe("withStart", () => {
	it("moves the start", () => {
		expect(withStart(range, 3.5, duration)).toEqual({ start: 3.5, end: 6 });
	});

	it("rounds into the selection", () => {
		expect(withStart(range, 2.7341, duration).start).toBe(2.74);
		expect(withStart(range, 2.74, duration).start).toBe(2.74);
	});

	it("runs to the end of the clip when it passes the end", () => {
		expect(withStart(range, 8, duration)).toEqual({ start: 8, end: duration });
	});

	it("leaves something to keep", () => {
		expect(withStart(range, 99, duration).start).toBe(9.92);
	});
});

describe("withEnd", () => {
	it("moves the end", () => {
		expect(withEnd(range, 4, duration)).toEqual({ start: 2, end: 4 });
	});

	it("rounds into the selection", () => {
		expect(withEnd(range, 4.7341, duration).end).toBe(4.73);
	});

	it("starts from the beginning when it passes the start", () => {
		expect(withEnd(range, 1, duration)).toEqual({ start: 0, end: 1 });
	});

	it("stops at the end of the clip", () => {
		expect(withEnd(range, 99, duration)).toEqual({ start: 2, end: duration });
	});
});

describe("dragged", () => {
	it("moves the handle that changed", () => {
		expect(dragged(range, [3, 6], duration)).toEqual({ start: 3, end: 6 });
		expect(dragged(range, [2, 5], duration)).toEqual({ start: 2, end: 5 });
	});

	it("keeps the start when only the end moves after a pick from playback", () => {
		const picked = withStart(range, 2.7341, duration);
		expect(dragged(picked, [2.74, 5], duration)).toEqual({
			start: 2.74,
			end: 5,
		});
	});

	it("stops where the handles meet", () => {
		expect(dragged(range, [6, 6], duration)).toEqual({ start: 5.9, end: 6 });
		expect(dragged(range, [2, 2], duration)).toEqual({ start: 2, end: 2.1 });
	});

	it("reaches the very end of the clip", () => {
		const values = [2, lastStep(duration)];
		expect(dragged(range, values, duration)).toEqual({
			start: 2,
			end: duration,
		});
	});
});
