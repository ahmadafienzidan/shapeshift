// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { handOff, takeIncoming } from "../lib/incoming";
import { OpenFiles } from "./OpenFiles";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const REPORT = new File(["hello"], "report.docx");

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function Page() {
	const [files, setFiles] = useState([REPORT]);
	return <OpenFiles files={files} onChange={setFiles} />;
}

const named = (selector: string, text: string) =>
	[...container.querySelectorAll<HTMLElement>(selector)].find((element) =>
		element.textContent?.startsWith(text),
	);

beforeEach(async () => {
	container = document.createElement("div");
	root = createRoot(container);
	await act(() =>
		root.render(
			<MemoryRouter initialEntries={["/id"]}>
				<LocaleProvider>
					<Page />
				</LocaleProvider>
			</MemoryRouter>,
		),
	);
});

afterEach(() => {
	act(() => root.unmount());
	handOff([]);
});

it("hands the files to the tool that is picked", async () => {
	const link = named("a", "Checksum");
	expect(link?.getAttribute("href")).toBe("/id/checksum");
	await act(() => link?.click());
	expect(takeIncoming(() => true)).toEqual([REPORT]);
});

it("stays empty once cleared, even if no tool took the files yet", async () => {
	await act(() => named("a", "Checksum")?.click());
	await act(() => named("button", "Kosongkan")?.click());
	expect(container.textContent).not.toContain("report.docx");
});
