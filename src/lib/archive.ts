import {
	BlobReader,
	BlobWriter,
	ERR_BAD_FORMAT,
	ERR_ENCRYPTED,
	ERR_EOCDR_NOT_FOUND,
	ERR_INVALID_PASSWORD,
	type FileEntry,
	getMimeType,
	ZipReader,
	ZipWriter,
} from "@zip.js/zip.js";
import { uniqueName } from "./files";

type OnProgress = (progress: number) => void;

const ERROR_IDS: Record<string, string> = {
	[ERR_BAD_FORMAT]: "zip.error.format",
	[ERR_EOCDR_NOT_FOUND]: "zip.error.format",
	[ERR_ENCRYPTED]: "zip.error.locked",
	[ERR_INVALID_PASSWORD]: "zip.error.password",
};

// The message id for errors the user can act on.
export function zipErrorId(error: unknown): string | undefined {
	return ERROR_IDS[(error as Error).message];
}

export const filePath = (file: File) => file.webkitRelativePath || file.name;

export function splitPath(path: string): { folder: string; name: string } {
	const slash = path.lastIndexOf("/");
	return { folder: path.slice(0, slash + 1), name: path.slice(slash + 1) };
}

export async function createArchive(
	files: File[],
	password: string,
	onProgress: OnProgress,
): Promise<Blob> {
	const writer = new ZipWriter(new BlobWriter("application/zip"), { password });
	const total = files.reduce((sum, file) => sum + file.size, 0);
	const taken = new Set<string>();
	let finished = 0;
	for (const file of files) {
		await writer.add(uniqueName(filePath(file), taken), new BlobReader(file), {
			lastModDate: new Date(file.lastModified),
			onprogress: (bytes) => onProgress((finished + bytes) / total),
		});
		finished += file.size;
	}
	return writer.close();
}

export async function openArchive(file: File): Promise<FileEntry[]> {
	const entries = await new ZipReader(new BlobReader(file)).getEntries();
	return entries.filter(
		(entry): entry is FileEntry =>
			!entry.directory &&
			// Hidden copies that macOS adds next to the real files.
			!entry.filename.startsWith("__MACOSX/"),
	);
}

// Stands in for an entry that has not been extracted, so it can be matched by
// name and type.
export function entryStub(entry: FileEntry): File {
	const { name } = splitPath(entry.filename);
	return new File([], name, { type: getMimeType(name) });
}

export async function extractEntry(
	entry: FileEntry,
	password: string,
	onProgress?: OnProgress,
): Promise<File> {
	const { name } = splitPath(entry.filename);
	const type = getMimeType(name);
	const blob = await entry.getData(new BlobWriter(type), {
		password,
		onprogress: (bytes, total) => onProgress?.(bytes / total),
	});
	return new File([blob], name, {
		type,
		lastModified: entry.lastModDate.getTime(),
	});
}

// Runs `extract` on each entry in turn, reporting overall progress by size.
async function eachEntry(
	entries: FileEntry[],
	onProgress: OnProgress,
	extract: (entry: FileEntry, onProgress: OnProgress) => Promise<void>,
) {
	const total = entries.reduce((sum, entry) => sum + entry.uncompressedSize, 0);
	let finished = 0;
	for (const entry of entries) {
		await extract(entry, (progress) =>
			onProgress((finished + progress * entry.uncompressedSize) / total),
		);
		finished += entry.uncompressedSize;
	}
}

export async function extractEntries(
	entries: FileEntry[],
	password: string,
	onProgress: OnProgress,
): Promise<File[]> {
	const files: File[] = [];
	await eachEntry(entries, onProgress, async (entry, onEntryProgress) => {
		files.push(await extractEntry(entry, password, onEntryProgress));
	});
	return files;
}

// Extracts into a new folder inside `parent`, so nothing already there can be
// overwritten, and returns the name of that folder.
export async function extractToFolder(
	entries: FileEntry[],
	password: string,
	parent: FileSystemDirectoryHandle,
	name: string,
	onProgress: OnProgress,
): Promise<string> {
	const taken = new Set<string>();
	for await (const existing of parent.keys()) taken.add(existing.toLowerCase());
	const target = await parent.getDirectoryHandle(uniqueName(name, taken), {
		create: true,
	});
	await eachEntry(entries, onProgress, async (entry, onEntryProgress) => {
		const { folder, name } = splitPath(entry.filename);
		let directory = target;
		for (const segment of folder.split("/").filter(Boolean)) {
			directory = await directory.getDirectoryHandle(segment, { create: true });
		}
		const file = await directory.getFileHandle(name, { create: true });
		await entry.getData(await file.createWritable(), {
			password,
			onprogress: (bytes, total) => onEntryProgress(bytes / total),
		});
	});
	return target.name;
}
