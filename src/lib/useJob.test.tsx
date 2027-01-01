// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it } from "vitest";
import { type Job, useJob } from "./useJob";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let job: ReturnType<typeof useJob>;
let root: ReturnType<typeof createRoot>;

function Harness() {
	job = useJob();
	return null;
}

// Starts work that only ends when it is told to.
function start() {
	let finish: (value: string) => void = () => {};
	let given: Job | undefined;
	let result: Promise<string | undefined> = Promise.resolve(undefined);
	act(() => {
		result = job.run((next) => {
			given = next;
			return new Promise<string>((resolve) => {
				finish = resolve;
			});
		});
	});
	return {
		given: given as unknown as Job,
		end: (value: string) =>
			act(async () => {
				finish(value);
				return result;
			}),
		result: () => result,
	};
}

beforeEach(() => {
	root = createRoot(document.createElement("div"));
	act(() =>
		root.render(
			<IntlProvider locale="en" messages={{ "zip.broken": "It is broken." }}>
				<Harness />
			</IntlProvider>,
		),
	);
});

afterEach(() => act(() => root.unmount()));

it("returns what the work returns and shows progress until then", async () => {
	const work = start();
	expect(job.progress).toBe(0);
	act(() => work.given.onProgress(0.4267));
	expect(job.progress).toBe(0.42);
	await work.end("done");
	expect(await work.result()).toBe("done");
	expect(job.progress).toBeUndefined();
});

it("returns nothing for canceled work, even when it finishes", async () => {
	const work = start();
	job.cancel();
	expect(work.given.signal.aborted).toBe(true);
	await work.end("too late");
	expect(await work.result()).toBeUndefined();
	expect(job.error).toBeUndefined();
});

it("keeps the progress of new work when canceled work ends after it", async () => {
	const old = start();
	job.cancel();
	const next = start();
	act(() => next.given.onProgress(0.5));
	act(() => old.given.onProgress(0.9));
	await old.end("too late");
	expect(job.progress).toBe(0.5);
});

it("translates errors it knows and shows others as they are", async () => {
	const fail = (message: string) =>
		act(async () => {
			await job.run(() => Promise.reject(new Error(message)));
		});
	await fail("zip.broken");
	expect(job.error).toBe("It is broken.");
	await fail("disk full");
	expect(job.error).toBe("Error: disk full");
});
