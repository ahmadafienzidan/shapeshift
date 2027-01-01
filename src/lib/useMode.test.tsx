// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import {
	MemoryRouter,
	type NavigateFunction,
	useLocation,
	useNavigate,
} from "react-router";
import { afterEach, beforeEach, expect, it } from "vitest";
import { KeepAlive } from "../components/KeepAlive";
import { pageFromPath } from "../seo/routes";
import { PDF_MODES, PDF_TOOL, VIDEO_MODES, VIDEO_TOOL } from "../tools";
import { useMode } from "./useMode";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let navigate: NavigateFunction;
let search: string;

function Pdf() {
	const [mode, setMode] = useMode(PDF_TOOL, PDF_MODES);
	return (
		<button type="button" onClick={() => setMode("sign")}>
			{mode}
		</button>
	);
}

function Video() {
	const [mode] = useMode(VIDEO_TOOL, VIDEO_MODES);
	return <p>{mode}</p>;
}

// Opened pages stay mounted, like they do in the app.
function Pages() {
	navigate = useNavigate();
	const location = useLocation();
	search = location.search;
	return (
		<KeepAlive
			active={pageFromPath(location.pathname)}
			render={(page) => {
				if (page === "pdf") return <Pdf />;
				return page === "video" ? <Video /> : null;
			}}
		/>
	);
}

const open = (path: string) => act(() => navigate(path));
const openTab = () => container.querySelector("button")?.textContent;

beforeEach(async () => {
	container = document.createElement("div");
	root = createRoot(container);
	await act(() =>
		root.render(
			<MemoryRouter>
				<Pages />
			</MemoryRouter>,
		),
	);
});

afterEach(() => act(() => root.unmount()));

it("opens a tool on its first tab", async () => {
	await open("/pdf");
	expect(openTab()).toBe("images-to-pdf");
});

it("opens the tab that a link asks for", async () => {
	await open("/pdf?mode=merge");
	expect(openTab()).toBe("merge");
	await open("/id/pdf?mode=protect");
	expect(openTab()).toBe("protect");
});

it("always names the open tab in the address", async () => {
	await open("/pdf");
	expect(search).toBe("?mode=images-to-pdf");
	await act(() => container.querySelector("button")?.click());
	expect(openTab()).toBe("sign");
	expect(search).toBe("?mode=sign");
	await open("/");
	expect(search).toBe("");
	await open("/pdf");
	expect(search).toBe("?mode=sign");
});

it("reopens a tool on the tab it was left on", async () => {
	await open("/pdf?mode=merge");
	await open("/");
	await open("/pdf");
	expect(openTab()).toBe("merge");
});

it("is not moved by another tool's tab of the same name", async () => {
	await open("/pdf?mode=merge");
	await open("/video?mode=compress");
	await open("/pdf");
	expect(openTab()).toBe("merge");
});
