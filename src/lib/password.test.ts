import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CHARACTER_SETS,
	entropyBits,
	generatePassword,
	randomIndex,
	strengthOf,
} from "./password";

const ALL = CHARACTER_SETS.map(({ id }) => id);

const many = (options: Parameters<typeof generatePassword>[0]) =>
	Array.from({ length: 300 }, () => generatePassword(options));

afterEach(() => vi.restoreAllMocks());

describe("randomIndex", () => {
	it("stays in range and reaches every value", () => {
		const seen = new Set(Array.from({ length: 500 }, () => randomIndex(6)));
		expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
	});

	it("redraws values that would make low numbers more likely", () => {
		const draws = [2 ** 32 - 1, 2 ** 32 - 6, 13];
		vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
			(array as unknown as Uint32Array)[0] = draws.shift() as number;
			return array;
		});
		// 2^32 leaves a remainder of 6 for 10, so the top 6 draws are unfair.
		expect(randomIndex(10)).toBe(3);
		expect(draws).toEqual([]);
	});
});

describe("generatePassword", () => {
	it("uses every chosen character set and nothing else", () => {
		for (const password of many({
			kind: "random",
			length: 8,
			sets: ["lowercase", "digits"],
			avoidLookalikes: false,
		})) {
			expect(password).toMatch(/^[a-z0-9]{8}$/);
			expect(password).toMatch(/[a-z]/);
			expect(password).toMatch(/[0-9]/);
		}
	});

	it("leaves out characters that are easy to mix up", () => {
		for (const password of many({
			kind: "random",
			length: 64,
			sets: ALL,
			avoidLookalikes: true,
		}))
			expect(password).not.toMatch(/[Il1|O0o]/);
	});

	it("builds pronounceable words that satisfy common password rules", () => {
		for (const password of many({ kind: "pronounceable", words: 3 }))
			expect(password).toMatch(
				/^[A-Z][aeiou]([a-z][aeiou]){2}(-([a-z][aeiou]){3}){2}-\d{2}$/,
			);
	});

	it("makes PINs of digits only, keeping leading zeros", () => {
		const pins = many({ kind: "pin", length: 4 });
		for (const pin of pins) expect(pin).toMatch(/^\d{4}$/);
		expect(pins.some((pin) => pin.startsWith("0"))).toBe(true);
	});
});

describe("entropyBits", () => {
	it("counts the choices behind each kind", () => {
		expect(entropyBits({ kind: "pin", length: 6 })).toBeCloseTo(19.93, 2);
		expect(
			entropyBits({
				kind: "random",
				length: 10,
				sets: ["lowercase"],
				avoidLookalikes: false,
			}),
		).toBeCloseTo(47, 1);
		expect(entropyBits({ kind: "pronounceable", words: 4 })).toBeCloseTo(
			84.55,
			2,
		);
	});

	it("drops when look-alikes are left out", () => {
		const options = { kind: "random", length: 20, sets: ALL } as const;
		expect(entropyBits({ ...options, avoidLookalikes: true })).toBeLessThan(
			entropyBits({ ...options, avoidLookalikes: false }),
		);
	});
});

describe("strengthOf", () => {
	it("rates by bits", () => {
		expect([20, 45, 64, 90].map(strengthOf)).toEqual([
			"weak",
			"fair",
			"strong",
			"excellent",
		]);
	});
});
