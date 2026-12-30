// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
	status: "done",
	results: [
		{ blob: new Blob(["x".repeat(100)]), name: "report.md", url: "blob:x" },
	],
};

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const show = (sizesComparable?: boolean) =>
	act(() =>
		root.render(
			<LocaleContext value={{ locale: "en", setLocale: () => {} }}>
				<IntlProvider locale="en" messages={messages}>
					<MemoryRouter>
						<FileQueue
							items={[item]}
							onClear={() => {}}
							zipName="files.zip"
							sizesComparable={sizesComparable}
						/>
					</MemoryRouter>
				</IntlProvider>
			</LocaleContext>,
		),
	);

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
});
