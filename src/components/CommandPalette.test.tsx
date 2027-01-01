// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { CommandPalette } from "./CommandPalette";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot>;
let address: string;

function Address() {
	const { pathname, search } = useLocation();
	address = `${pathname}${search}`;
	return null;
}

const typeIn = (text: string) =>
	act(() => {
		const input = document.querySelector("input") as HTMLInputElement;
		Object.getOwnPropertyDescriptor(
			HTMLInputElement.prototype,
			"value",
		)?.set?.call(input, text);
		input.dispatchEvent(new Event("input", { bubbles: true }));
	});

const firstResult = () =>
	document.querySelector<HTMLElement>('[role="option"]');

beforeEach(async () => {
	root = createRoot(document.createElement("div"));
	await act(() =>
		root.render(
			<MemoryRouter>
				<LocaleProvider>
					<CommandPalette isOpen onOpenChange={vi.fn()} />
					<Address />
				</LocaleProvider>
			</MemoryRouter>,
		),
	);
});

afterEach(() => act(() => root.unmount()));

it.each([
	["merge pdf", "/pdf?mode=merge"],
	["trim video", "/video?mode=trim"],
	["make gif", "/video?mode=gif"],
	["rekam kamera", "/record?mode=camera"],
	["open zip", "/zip?mode=open"],
	["scan", "/qr?mode=scan"],
	["palette", "/color?mode=palette"],
	["uuid", "/devtools?mode=uuid"],
	["base64 to file", "/base64?mode=decode-file"],
])("leads from %j to the right tab", async (query, path) => {
	await typeIn(query);
	await act(() => firstResult()?.click());
	expect(address).toBe(path);
});
