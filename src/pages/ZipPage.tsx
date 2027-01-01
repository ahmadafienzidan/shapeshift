import {
	Button,
	Chip,
	Input,
	Label,
	ProgressBar,
	SearchField,
	TextField,
} from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { FileEntry } from "@zip.js/zip.js";
import {
	Dices,
	Download,
	Eye,
	EyeOff,
	FolderDown,
	LockKeyhole,
	PackagePlus,
	RotateCcw,
	X,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { useSearchParams } from "react-router";
import { ContinueWith } from "../components/ContinueWith";
import { CopyButton } from "../components/CopyButton";
import { Dropzone } from "../components/Dropzone";
import { KeepAlive } from "../components/KeepAlive";
import { ModeTabs } from "../components/ModeTabs";
import { ToolPage } from "../components/ToolPage";
import {
	createArchive,
	entryStub,
	extractEntries,
	extractEntry,
	extractToFolder,
	filePath,
	openArchive,
	splitPath,
	zipErrorId,
} from "../lib/archive";
import { downloadBlob, formatBytes } from "../lib/files";
import { generatePassword } from "../lib/password";
import { ZIP_KIND } from "../lib/zipKind";
import { ZIP_MODES, ZIP_TOOL, type ZipMode } from "../tools";

// File System Access API (Chromium), not in lib.dom yet.
declare global {
	interface Window {
		showDirectoryPicker?: (options: {
			mode: "readwrite";
		}) => Promise<FileSystemDirectoryHandle>;
	}
}

// Archives can hold thousands of files; only this many rows are drawn.
const MAX_ROWS = 200;

const FILTER_FROM = 12;

function PasswordField({
	labelId,
	value,
	onChange,
	canSuggest = false,
}: {
	labelId: string;
	value: string;
	onChange: (value: string) => void;
	canSuggest?: boolean;
}) {
	const intl = useIntl();
	const [shown, setShown] = useState(false);

	const suggest = () => {
		onChange(
			generatePassword({
				kind: "random",
				length: 20,
				sets: ["lowercase", "uppercase", "digits"],
				avoidLookalikes: true,
			}),
		);
		setShown(true);
	};

	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-end gap-2">
				<TextField
					value={value}
					onChange={onChange}
					type={shown ? "text" : "password"}
					className="min-w-0 flex-1"
				>
					<Label>
						<FormattedMessage id={labelId} />
					</Label>
					<Input autoComplete="off" className="font-mono" />
				</TextField>
				<Button
					isIconOnly
					variant="outline"
					aria-label={intl.formatMessage({
						id: shown ? "zip.password.hide" : "zip.password.show",
					})}
					onPress={() => setShown(!shown)}
				>
					{shown ? <EyeOff size={16} /> : <Eye size={16} />}
				</Button>
			</div>
			{canSuggest && (
				<div className="flex gap-1">
					<Button variant="ghost" size="sm" onPress={suggest}>
						<Dices size={14} />
						<FormattedMessage id="zip.password.suggest" />
					</Button>
					<CopyButton text={value} />
				</div>
			)}
		</div>
	);
}

function FileRow({
	path,
	size,
	locked = false,
	action,
}: {
	path: string;
	size: number;
	locked?: boolean;
	action: ReactNode;
}) {
	const { folder, name } = splitPath(path);
	return (
		<li className="flex items-center gap-4 px-5 py-2.5 hover:bg-surface-secondary">
			<div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded bg-default px-1">
				{locked ? (
					<LockKeyhole size={16} className="text-muted" />
				) : (
					<span className="max-w-full truncate font-mono text-[0.625rem] text-muted uppercase">
						{name.includes(".") ? name.split(".").pop() : "—"}
					</span>
				)}
			</div>
			<div className="flex min-w-0 flex-1 flex-col">
				<p className="truncate font-medium text-sm">{name}</p>
				<span className="truncate font-mono text-muted text-xs">
					{formatBytes(size)}
					{folder && ` · ${folder}`}
				</span>
			</div>
			{action}
		</li>
	);
}

function Progress({ value }: { value: number }) {
	const intl = useIntl();
	return (
		<ProgressBar
			aria-label={intl.formatMessage({ id: "queue.status.processing" })}
			value={Math.round(value * 100)}
			size="sm"
		>
			<ProgressBar.Track className="rounded-none">
				<ProgressBar.Fill className="rounded-none" />
			</ProgressBar.Track>
		</ProgressBar>
	);
}

// Runs one job at a time and keeps its progress and error for display.
function useJob() {
	const intl = useIntl();
	const [progress, setProgress] = useState<number>();
	const [error, setError] = useState<string>();

	const run = async <T,>(
		job: (onProgress: (progress: number) => void) => Promise<T>,
	): Promise<T | undefined> => {
		setError(undefined);
		setProgress(0);
		try {
			return await job(setProgress);
		} catch (caught) {
			const id = zipErrorId(caught);
			setError(id ? intl.formatMessage({ id }) : String(caught));
		} finally {
			setProgress(undefined);
		}
	};

	return { run, progress, error, clearError: () => setError(undefined) };
}

function CreateZip({ toolbar }: { toolbar: ReactNode }) {
	const intl = useIntl();
	const t = (id: string) => intl.formatMessage({ id });
	const [files, setFiles] = useState<File[]>([]);
	const [name, setName] = useState("archive");
	const [password, setPassword] = useState("");
	const [output, setOutput] = useState<{ file: File; url: string }>();
	const { run, progress, error, clearError } = useJob();

	const reset = () => {
		if (output) URL.revokeObjectURL(output.url);
		setOutput(undefined);
		clearError();
	};

	// A finished ZIP no longer matches once anything about it changes.
	const change =
		<T,>(set: (value: T) => void) =>
		(value: T) => {
			reset();
			set(value);
		};

	const create = async () => {
		reset();
		const blob = await run((onProgress) =>
			createArchive(files, password, onProgress),
		);
		if (!blob) return;
		const file = new File([blob], `${name}.zip`, { type: blob.type });
		setOutput({ file, url: URL.createObjectURL(blob) });
	};

	return (
		<ToolPage
			tool={ZIP_TOOL}
			toolbar={toolbar}
			options={
				<>
					<TextField value={name} onChange={change(setName)}>
						<Label>
							<FormattedMessage id="zip.name" />
						</Label>
						<Input />
					</TextField>
					<PasswordField
						labelId="zip.password"
						value={password}
						onChange={change(setPassword)}
						canSuggest
					/>
					<p className="text-muted text-xs">
						<FormattedMessage id="zip.password.hint" />
					</p>
				</>
			}
		>
			<Dropzone
				kind={{ accept: [], matches: () => true, formats: t("base64.anyFile") }}
				onFiles={(added) => change(setFiles)([...files, ...added])}
			/>

			{files.length > 0 && (
				<section className="overflow-hidden rounded-xl border border-border bg-surface">
					<div className="flex flex-wrap items-center justify-between gap-4 border-separator border-b p-5">
						<div className="flex flex-col gap-1">
							<p className="eyebrow text-muted">
								<FormattedMessage id="queue.title" />
							</p>
							<p className="font-mono text-sm">
								<FormattedMessage
									id="combine.count"
									values={{ count: files.length }}
								/>
								{" · "}
								{formatBytes(files.reduce((sum, file) => sum + file.size, 0))}
							</p>
						</div>
						<Button
							variant="ghost"
							size="sm"
							onPress={() => change(setFiles)([])}
						>
							<RotateCcw size={16} />
							<FormattedMessage id="combine.clear" />
						</Button>
					</div>

					<ul className="flex max-h-[28rem] flex-col divide-y divide-separator overflow-y-auto">
						{files.slice(0, MAX_ROWS).map((file, index) => (
							<FileRow
								// biome-ignore lint/suspicious/noArrayIndexKey: the same file can be added twice
								key={index}
								path={filePath(file)}
								size={file.size}
								action={
									<Button
										isIconOnly
										variant="ghost"
										size="sm"
										aria-label={t("combine.remove")}
										onPress={() =>
											change(setFiles)(files.filter((item) => item !== file))
										}
									>
										<X size={14} />
									</Button>
								}
							/>
						))}
					</ul>
					{files.length > MAX_ROWS && (
						<p className="border-separator border-t px-5 py-2.5 text-muted text-sm">
							<FormattedMessage
								id="zip.moreToPack"
								values={{ count: files.length - MAX_ROWS }}
							/>
						</p>
					)}

					{progress !== undefined && <Progress value={progress} />}
					<div className="flex flex-wrap items-center justify-between gap-4 border-separator border-t bg-surface-secondary p-5">
						<div className="flex min-w-0 flex-1 items-center gap-3">
							{output && (
								<>
									<div className="flex min-w-0 flex-col">
										<p className="truncate font-medium text-sm">
											{output.file.name}
										</p>
										<span className="font-mono text-muted text-xs">
											{formatBytes(output.file.size)}
										</span>
									</div>
									{password && (
										<Chip size="sm" variant="soft" color="success">
											<LockKeyhole size={12} />
											<FormattedMessage id="zip.locked" />
										</Chip>
									)}
								</>
							)}
							{error && <p className="text-danger text-sm">{error}</p>}
						</div>
						{output ? (
							<a
								href={output.url}
								download={output.file.name}
								className={buttonVariants({
									variant: "primary",
									className: "font-semibold",
								})}
							>
								<Download size={16} />
								<FormattedMessage id="queue.download" />
							</a>
						) : (
							<Button
								variant="primary"
								className="font-semibold"
								isDisabled={progress !== undefined || name.trim() === ""}
								onPress={create}
							>
								<PackagePlus size={16} />
								<FormattedMessage id="zip.create" />
							</Button>
						)}
					</div>
				</section>
			)}
		</ToolPage>
	);
}

function OpenZip({ toolbar }: { toolbar: ReactNode }) {
	const intl = useIntl();
	const t = (id: string) => intl.formatMessage({ id });
	const [archive, setArchive] = useState<{
		name: string;
		entries: FileEntry[];
	}>();
	const [password, setPassword] = useState("");
	const [query, setQuery] = useState("");
	const [extracted, setExtracted] = useState<string>();
	const { run, progress, error, clearError } = useJob();

	const close = () => {
		setArchive(undefined);
		setPassword("");
		setQuery("");
		setExtracted(undefined);
		clearError();
	};

	const open = async ([file]: File[]) => {
		if (!file) return;
		close();
		const entries = await run(() => openArchive(file));
		if (entries) {
			setArchive({ name: file.name.replace(/\.zip$/i, ""), entries });
		}
	};

	const entries = archive?.entries ?? [];
	const matching = entries.filter((entry) =>
		entry.filename.toLowerCase().includes(query.trim().toLowerCase()),
	);
	const busy = progress !== undefined;

	const download = async (wanted: FileEntry[]) => {
		const files = await run((onProgress) =>
			extractEntries(wanted, password, onProgress),
		);
		for (const file of files ?? []) downloadBlob(file, file.name);
	};

	const extract = async () => {
		if (!archive || !window.showDirectoryPicker) return;
		setExtracted(undefined);
		// Checked before asking for a folder, so a wrong password leaves no
		// empty one behind.
		const [locked] = entries
			.filter((entry) => entry.encrypted)
			.sort((a, b) => a.uncompressedSize - b.uncompressedSize);
		const unlocked = await run(async () => {
			if (locked) await extractEntry(locked, password);
			return true;
		});
		if (!unlocked) return;
		let parent: FileSystemDirectoryHandle;
		try {
			parent = await window.showDirectoryPicker({ mode: "readwrite" });
		} catch (caught) {
			if ((caught as Error).name === "AbortError") return;
			throw caught;
		}
		setExtracted(
			await run((onProgress) =>
				extractToFolder(entries, password, parent, archive.name, onProgress),
			),
		);
	};

	return (
		<ToolPage tool={ZIP_TOOL} toolbar={toolbar}>
			<Dropzone kind={ZIP_KIND} onFiles={open} single />

			{!archive && error && (
				<p className="rounded-xl border border-danger/40 bg-danger-soft p-4 text-danger-soft-foreground text-sm">
					{error}
				</p>
			)}

			{archive && (
				<section className="overflow-hidden rounded-xl border border-border bg-surface">
					<div className="flex flex-wrap items-center justify-between gap-4 border-separator border-b p-5">
						<div className="flex min-w-0 flex-col gap-1">
							<p className="truncate font-medium">{archive.name}.zip</p>
							<p className="font-mono text-muted text-xs">
								<FormattedMessage
									id="combine.count"
									values={{ count: entries.length }}
								/>
								{" · "}
								{formatBytes(
									entries.reduce(
										(sum, entry) => sum + entry.uncompressedSize,
										0,
									),
								)}
							</p>
						</div>
						<div className="flex flex-wrap gap-2">
							<Button variant="ghost" size="sm" onPress={close}>
								<RotateCcw size={16} />
								<FormattedMessage id="combine.clear" />
							</Button>
							<ContinueWith
								files={entries.map(entryStub)}
								load={(matches) =>
									run((onProgress) =>
										extractEntries(
											entries.filter((entry) => matches(entryStub(entry))),
											password,
											onProgress,
										),
									)
								}
								isDisabled={busy}
							/>
							<Button
								variant="primary"
								size="sm"
								className="font-semibold"
								isDisabled={busy || entries.length === 0}
								onPress={() =>
									window.showDirectoryPicker ? extract() : download(entries)
								}
							>
								<FolderDown size={16} />
								<FormattedMessage
									id={
										window.showDirectoryPicker
											? "zip.extract"
											: "zip.downloadAll"
									}
								/>
							</Button>
						</div>
					</div>

					{entries.some((entry) => entry.encrypted) && (
						<div className="flex flex-col gap-3 border-separator border-b bg-surface-secondary p-5">
							<p className="text-sm">
								<FormattedMessage id="zip.unlock" />
							</p>
							<div className="max-w-sm">
								<PasswordField
									labelId="zip.unlock.password"
									value={password}
									onChange={(value) => {
										setPassword(value);
										clearError();
									}}
								/>
							</div>
						</div>
					)}

					{entries.length >= FILTER_FROM && (
						<div className="border-separator border-b p-3">
							<SearchField
								fullWidth
								value={query}
								onChange={setQuery}
								aria-label={t("zip.find")}
							>
								<SearchField.Group>
									<SearchField.SearchIcon />
									<SearchField.Input placeholder={t("zip.find")} />
									<SearchField.ClearButton />
								</SearchField.Group>
							</SearchField>
						</div>
					)}

					{progress !== undefined && <Progress value={progress} />}
					{error && (
						<p className="border-separator border-b px-5 py-3 text-danger text-sm">
							{error}
						</p>
					)}
					{extracted && (
						<p className="border-separator border-b px-5 py-3 text-sm text-success">
							<FormattedMessage
								id="zip.extracted"
								values={{ count: entries.length, folder: extracted }}
							/>
						</p>
					)}

					<ul className="flex max-h-[32rem] flex-col divide-y divide-separator overflow-y-auto">
						{matching.slice(0, MAX_ROWS).map((entry) => (
							<FileRow
								key={entry.offset}
								path={entry.filename}
								size={entry.uncompressedSize}
								locked={entry.encrypted && password === ""}
								action={
									<Button
										isIconOnly
										variant="outline"
										size="sm"
										isDisabled={busy}
										aria-label={t("queue.download")}
										onPress={() => download([entry])}
									>
										<Download size={16} />
									</Button>
								}
							/>
						))}
					</ul>
					{matching.length === 0 && (
						<p className="px-5 py-8 text-center text-muted text-sm">
							{entries.length === 0 ? (
								<FormattedMessage id="zip.empty" />
							) : (
								<FormattedMessage id="zip.noMatch" values={{ query }} />
							)}
						</p>
					)}
					{matching.length > MAX_ROWS && (
						<p className="border-separator border-t px-5 py-2.5 text-muted text-sm">
							<FormattedMessage
								id="zip.more"
								values={{ shown: MAX_ROWS, total: matching.length }}
							/>
						</p>
					)}
				</section>
			)}
		</ToolPage>
	);
}

export function ZipPage() {
	const intl = useIntl();
	// The mode lives in the URL so opened files can link to one.
	const [params, setParams] = useSearchParams();
	const mode: ZipMode =
		ZIP_MODES.find((entry) => entry.id === params.get("mode"))?.id ?? "create";

	const toolbar = (
		<ModeTabs
			label={intl.formatMessage({ id: "tool.zip.name" })}
			value={mode}
			onChange={(next: ZipMode) => setParams({ mode: next }, { replace: true })}
			modes={ZIP_MODES}
		/>
	);

	return (
		<KeepAlive
			active={mode}
			render={(mode) =>
				mode === "create" ? (
					<CreateZip toolbar={toolbar} />
				) : (
					<OpenZip toolbar={toolbar} />
				)
			}
		/>
	);
}
