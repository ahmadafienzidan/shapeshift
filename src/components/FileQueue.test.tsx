// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../i18n/en.json";
import { LocaleContext } from "../i18n/locale";
import type { BatchItem } from "../lib/useBatch";
import { FileQueue } from "./FileQueue";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const item: BatchItem = {
	id: "report",
	file: new File(["x".repeat(1000)], "report.pdf"),
	controller: new AbortController(),
	status: "done",
	results: [
		{ blob: new Blob(["x".repeat(100)]), name: "report.md", url: "blob:x" },
	],
};

const onCancel = vi.fn();

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const show = (sizesComparable?: boolean, items = [item]) =>
	act(() =>
		root.render(
			<LocaleContext value={{ locale: "en", setLocale: () => {} }}>
				<IntlProvider locale="en" messages={messages}>
					<MemoryRouter>
						<FileQueue
							items={items}
							onCancel={onCancel}
							onClear={() => {}}
							zipName="files.zip"
							sizesComparable={sizesComparable}
						/>
					</MemoryRouter>
				</IntlProvider>
			</LocaleContext>,
		),
	);

const copyButton = () =>
	container.querySelector<HTMLButtonElement>('li [aria-label="Copy"]');

beforeEach(() => {
	container = document.createElement("div");
	root = createRoot(container);
});

afterEach(() => act(() => root.unmount()));

describe("FileQueue", () => {
	it("shows the size change on a row when sizes are comparable", () => {
		show();
		expect(container.querySelector("li")?.textContent).toContain("(-90%)");
	});

	it("shows only the sizes when the output is another kind of file", () => {
		show(false);
		const row = container.querySelector("li")?.textContent;
		expect(row).toContain("→");
		expect(row).not.toContain("%");
	});

	it("copies the text of a text result", async () => {
		const writeText = vi.fn(async () => {});
		vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
		const blob = new Blob(["# Report"], { type: "text/markdown" });
		show(false, [
			{ ...item, results: [{ blob, name: "report.md", url: "blob:x" }] },
		]);
		await act(async () => copyButton()?.click());
		await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("# Report"));
		vi.unstubAllGlobals();
	});

	it("shows how far along a file is and cancels it", () => {
		const processing: BatchItem = {
			...item,
			status: "processing",
			progress: 0.42,
			results: [],
		};
		show(true, [processing]);
		expect(container.querySelector("li")?.textContent).toContain("42%");
		act(() =>
			container
				.querySelector<HTMLButtonElement>('li [aria-label="Cancel"]')
				?.click(),
		);
		expect(onCancel).toHaveBeenCalledWith(processing);
	});

	it("offers no copy button for other results", () => {
		const blob = new Blob(["x"], { type: "application/pdf" });
		show(true, [
			{ ...item, results: [{ blob, name: "report.pdf", url: "blob:x" }] },
		]);
		expect(copyButton()).toBeNull();
	});
});
