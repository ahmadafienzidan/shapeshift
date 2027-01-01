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
	["convert", "/convert"],
	["heic to jpg", "/convert"],
	["jpg to pdf", "/pdf?mode=images-to-pdf"],
	["foto ke pdf", "/pdf?mode=images-to-pdf"],
	["pdf to jpg", "/pdf?mode=pdf-to-images"],
	["pdf ke png", "/pdf?mode=pdf-to-images"],
	["pdf to text", "/pdf?mode=pdf-to-md"],
	["split pdf", "/pdf?mode=organize"],
	["hapus halaman", "/pdf?mode=organize"],
	["unlock pdf", "/pdf?mode=protect"],
	["ttd", "/pdf?mode=sign"],
	["mp4 to mp3", "/video?mode=audio"],
	["mov to mp4", "/video?mode=compress"],
	["potong video", "/video?mode=trim"],
	["webcam", "/record?mode=camera"],
	["rekam suara", "/record?mode=sound"],
	["unzip", "/zip?mode=open"],
	["kunci zip", "/zip?mode=create"],
	["wifi", "/qr?mode=generate"],
	["baca barcode", "/qr?mode=scan"],
	["reduce image size", "/compress"],
	["kecilkan foto", "/compress"],
	["potong foto", "/crop"],
	["kolase", "/merge"],
	["extract text", "/ocr"],
	["foto ke teks", "/ocr"],
	["hapus lokasi foto", "/metadata"],
	["color picker", "/color?mode=convert"],
	["json to csv", "/data"],
	["sha256", "/checksum"],
	["uppercase", "/text"],
	["catatan", "/markdown"],
	["epoch", "/devtools?mode=timestamp"],
	["edit foto", "/crop"],
	["edit pdf", "/pdf"],
	["edit video", "/video"],
	["gabung foto", "/merge"],
	["gabung foto jadi pdf", "/pdf?mode=images-to-pdf"],
	["merge photos into pdf", "/pdf?mode=images-to-pdf"],
	["whatsapp", "/video?mode=compress"],
	["cara kompres video", "/video?mode=compress"],
	["kompres video buat wa", "/video?mode=compress"],
	["cara mengecilkan ukuran foto", "/compress"],
	["ubah foto iphone ke jpg", "/convert"],
])("leads from %j to the right tab", async (query, path) => {
	await typeIn(query);
	await act(() => firstResult()?.click());
	expect(address).toBe(path);
});

it("says so when it only found something close", async () => {
	const note = "Nothing matches exactly";
	await typeIn("compress video");
	expect(document.body.textContent).not.toContain(note);
	await typeIn("compress video quickly");
	expect(document.body.textContent).toContain(note);
	await typeIn("translate");
	expect(document.body.textContent).not.toContain(note);
});
