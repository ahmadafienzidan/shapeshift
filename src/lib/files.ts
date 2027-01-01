import { zipSync } from "fflate";
import type { DropItem } from "react-aria-components";

export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
	return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

// Files chosen with a folder picker know their path inside that folder.
// Dropped ones don't, so it is filled in the same way.
async function collectItem(item: DropItem, folder = ""): Promise<File[]> {
	if (item.kind === "file") {
		const file = await item.getFile();
		if (folder === "") return [file];
		return [
			Object.defineProperty(file, "webkitRelativePath", {
				value: `${folder}${file.name}`,
			}),
		];
	}
	if (item.kind === "directory") {
		const files: File[] = [];
		for await (const entry of item.getEntries()) {
			files.push(...(await collectItem(entry, `${folder}${item.name}/`)));
		}
		return files;
	}
	return [];
}

export async function collectDropItems(items: DropItem[]): Promise<File[]> {
	return (await Promise.all(items.map((item) => collectItem(item)))).flat();
}

export function stripExtension(name: string): string {
	return name.includes(".") ? name.slice(0, name.lastIndexOf(".")) : name;
}

// Case is ignored because Windows and macOS treat "A.jpg" and "a.jpg" as the
// same file.
export function uniqueName(name: string, taken: Set<string>): string {
	const dot = name.lastIndexOf(".");
	const end = dot > name.lastIndexOf("/") ? dot : name.length;
	let unique = name;
	for (let index = 2; taken.has(unique.toLowerCase()); index++) {
		unique = `${name.slice(0, end)} (${index})${name.slice(end)}`;
	}
	taken.add(unique.toLowerCase());
	return unique;
}

export async function createZip(
	files: { name: string; blob: Blob }[],
): Promise<Blob> {
	const taken = new Set<string>();
	const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
	for (const file of files) {
		entries[uniqueName(file.name, taken)] = [
			new Uint8Array(await file.blob.arrayBuffer()),
			{ level: 0 },
		];
	}
	return new Blob([zipSync(entries)], { type: "application/zip" });
}

export function downloadBlob(blob: Blob, name: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.click();
	URL.revokeObjectURL(url);
}
