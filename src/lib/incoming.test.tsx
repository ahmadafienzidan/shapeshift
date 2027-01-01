// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { KeepAlive } from "../components/KeepAlive";
import { handOff, takeIncoming, useIncoming } from "./incoming";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const isPdf = (file: File) => file.name.endsWith(".pdf");

function Tool() {
	const [names, setNames] = useState("nothing");
	useIncoming(isPdf, (files) =>
		setNames(files.map((file) => file.name).join()),
	);
	return <p>{names}</p>;
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const open = (page: "tool" | "other") =>
	act(() =>
		root.render(
			<KeepAlive
				active={page}
				render={(key) => (key === "tool" ? <Tool /> : null)}
			/>,
		),
	);

const shown = () => container.querySelector("p")?.textContent;

beforeEach(() => {
	container = document.createElement("div");
	root = createRoot(container);
});

afterEach(() => act(() => root.unmount()));

it("gives waiting files to a tool when it opens", () => {
	handOff([new File([], "a.pdf")]);
	open("tool");
	expect(shown()).toBe("a.pdf");
});

it("gives them to a tool that already had files open", () => {
	handOff([new File([], "a.pdf")]);
	open("tool");
	open("other");
	handOff([new File([], "b.pdf")]);
	open("tool");
	expect(shown()).toBe("b.pdf");
});

it("leaves files the tool cannot open for another one", () => {
	handOff([new File([], "photo.png")]);
	open("tool");
	expect(shown()).toBe("nothing");
	expect(takeIncoming(() => true)).toHaveLength(1);
});
