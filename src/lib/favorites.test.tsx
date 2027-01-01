// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COMPRESS_TOOL, PDF_TOOL, type Tool } from "../tools";
import { useFavorites } from "./favorites";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let toggle: (tool: Tool) => void;

function List() {
	const favorites = useFavorites();
	toggle = favorites.toggle;
	return <p>{favorites.favorites.map((tool) => tool.id).join()}</p>;
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const show = () =>
	act(() =>
		root.render(
			<>
				<List />
				<List />
			</>,
		),
	);

const lists = () =>
	[...container.querySelectorAll("p")].map((list) => list.textContent);

beforeEach(() => {
	localStorage.clear();
	container = document.createElement("div");
	root = createRoot(container);
});

afterEach(() => act(() => root.unmount()));

describe("useFavorites", () => {
	it("starts empty", () => {
		show();
		expect(lists()).toEqual(["", ""]);
	});

	it("pins in the order chosen, everywhere at once, and remembers it", () => {
		show();
		act(() => toggle(PDF_TOOL));
		act(() => toggle(COMPRESS_TOOL));
		expect(lists()).toEqual(["pdf,compress", "pdf,compress"]);
		expect(localStorage.getItem("favorites")).toBe('["pdf","compress"]');
	});

	it("unpins a tool that is already pinned", () => {
		localStorage.setItem("favorites", '["pdf","compress"]');
		show();
		act(() => toggle(PDF_TOOL));
		expect(lists()).toEqual(["compress", "compress"]);
	});

	it("skips tools that no longer exist", () => {
		localStorage.setItem("favorites", '["gone","pdf"]');
		show();
		expect(lists()).toEqual(["pdf", "pdf"]);
	});

	it("follows changes made in another tab", () => {
		show();
		localStorage.setItem("favorites", '["compress"]');
		act(() => window.dispatchEvent(new Event("storage")));
		expect(lists()).toEqual(["compress", "compress"]);
	});
});
