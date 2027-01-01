// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type Processor, useBatch } from "./useBatch";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let batch: ReturnType<typeof useBatch>;
let root: ReturnType<typeof createRoot>;

function Harness() {
	batch = useBatch();
	return null;
}

const files = (...names: string[]) => names.map((name) => new File([], name));

const statuses = () =>
	batch.items.map((item) => `${item.file.name} ${item.status}`);

// Starts files whose work only ends when it is told to.
async function start(...names: string[]) {
	const finish: Record<string, () => void> = {};
	const process = vi.fn<Processor>(
		(file) =>
			new Promise((resolve) => {
				finish[file.name] = () =>
					resolve([{ blob: new Blob([]), name: `${file.name}.out` }]);
			}),
	);
	await act(async () => batch.add(files(...names), process));
	return {
		process,
		finish: async (name: string) => act(async () => finish[name]?.()),
	};
}

beforeEach(() => {
	vi.stubGlobal("URL", { createObjectURL: () => "blob:x" });
	root = createRoot(document.createElement("div"));
	act(() => root.render(<Harness />));
});

afterEach(() => {
	act(() => root.unmount());
	vi.unstubAllGlobals();
});

it("works through files one at a time", async () => {
	const { finish } = await start("a", "b");
	expect(statuses()).toEqual(["a processing", "b queued"]);
	await finish("a");
	expect(statuses()).toEqual(["a done", "b processing"]);
});

it("reports progress in whole percents", async () => {
	const { process } = await start("a");
	const job = process.mock.calls[0]?.[1];
	await act(async () => job?.onProgress(0.4267));
	expect(batch.items[0]?.progress).toBe(0.42);
});

it("skips a queued file that was canceled", async () => {
	const { process, finish } = await start("a", "b", "c");
	act(() => batch.cancel(batch.items[1] as (typeof batch.items)[number]));
	await finish("a");
	expect(statuses()).toEqual(["a done", "c processing"]);
	expect(process.mock.calls.map(([file]) => file.name)).toEqual(["a", "c"]);
});

it("drops the result of a file canceled while it was processed", async () => {
	const { process, finish } = await start("a", "b");
	act(() => batch.cancel(batch.items[0] as (typeof batch.items)[number]));
	expect(process.mock.calls[0]?.[1].signal.aborted).toBe(true);
	await finish("a");
	expect(statuses()).toEqual(["b processing"]);
});
