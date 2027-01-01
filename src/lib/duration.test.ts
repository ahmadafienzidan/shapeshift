import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "./duration";

describe("formatDuration", () => {
	it("shows minutes, seconds, and tenths", () => {
		expect(formatDuration(0)).toBe("0:00.0");
		expect(formatDuration(83.54)).toBe("1:23.5");
	});

	it("adds hours only when there are any", () => {
		expect(formatDuration(3723)).toBe("1:02:03.0");
	});

	it("can show more decimals", () => {
		expect(formatDuration(83.546, 2)).toBe("1:23.55");
	});

	it("can leave them out", () => {
		expect(formatDuration(65, 0)).toBe("1:05");
		expect(formatDuration(3605, 0)).toBe("1:00:05");
	});

	it("carries rounding into the next minute", () => {
		expect(formatDuration(59.97)).toBe("1:00.0");
		expect(formatDuration(3599.99)).toBe("1:00:00.0");
	});
});

describe("parseDuration", () => {
	it("reads seconds, minutes, and hours", () => {
		expect(parseDuration("83.5")).toBe(83.5);
		expect(parseDuration("1:23.5")).toBe(83.5);
		expect(parseDuration(" 1:02:03 ")).toBe(3723);
	});

	it("accepts a decimal comma", () => {
		expect(parseDuration("1:23,5")).toBe(83.5);
	});

	it("rejects anything else", () => {
		for (const text of ["", "abc", "1:", "-5", "1:2:3:4"]) {
			expect(parseDuration(text)).toBeUndefined();
		}
	});
});
