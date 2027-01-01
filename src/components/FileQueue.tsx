import { Button, Chip, ProgressBar } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import {
	Archive,
	Check,
	Copy,
	Download,
	FileCheck,
	FileX,
	Trash2,
	X,
} from "lucide-react";
import { FormattedMessage, useIntl } from "react-intl";
import {
	createZip,
	downloadBlob,
	formatBytes,
	stripExtension,
} from "../lib/files";
import type { BatchItem } from "../lib/useBatch";
import { useCopy } from "../lib/useCopy";
import { ContinueWith } from "./ContinueWith";

const STATUS_COLOR = {
	queued: "default",
	processing: "accent",
	done: "success",
	error: "danger",
} as const;

function SizeChange({
	before,
	after,
	comparable,
}: {
	before: number;
	after: number;
	comparable: boolean;
}) {
	const intl = useIntl();
	const delta = (after - before) / before;
	return (
		<span className="font-mono text-muted text-xs">
			{formatBytes(before)} → {formatBytes(after)}
			{comparable && (
				<span className={delta <= 0 ? "text-success" : "text-warning"}>
					{" "}
					({delta > 0 ? "+" : ""}
					{intl.formatNumber(delta, {
						style: "percent",
						maximumFractionDigits: 0,
					})}
					)
				</span>
			)}
		</span>
	);
}

function totalSize(item: BatchItem): number {
	return item.results.reduce((sum, result) => sum + result.blob.size, 0);
}

function CopyText({ blob }: { blob: Blob }) {
	const intl = useIntl();
	const { copied, copy } = useCopy();
	return (
		<Button
			isIconOnly
			variant="outline"
			size="sm"
			aria-label={intl.formatMessage({
				id: copied ? "data.copied" : "data.copy",
			})}
			onPress={async () => copy(await blob.text())}
		>
			{copied ? <Check size={16} /> : <Copy size={16} />}
		</Button>
	);
}

function Preview({ item }: { item: BatchItem }) {
	const [first] = item.results;
	if (first?.blob.type.startsWith("image/")) {
		return <img src={first.url} alt="" className="size-full object-cover" />;
	}
	if (first?.blob.type.startsWith("video/")) {
		return (
			<video
				src={first.url}
				muted
				playsInline
				preload="metadata"
				className="size-full object-cover"
			/>
		);
	}
	if (item.status === "error") {
		return <FileX size={20} className="text-danger" />;
	}
	if (item.status === "done") {
		return <FileCheck size={20} className="text-muted" />;
	}
	return <div className="size-full animate-pulse bg-default-hover" />;
}

function QueueRow({
	item,
	onCancel,
	sizesComparable,
}: {
	item: BatchItem;
	onCancel: (item: BatchItem) => void;
	sizesComparable: boolean;
}) {
	const intl = useIntl();
	// Tools throw message ids (e.g. "pdf.error.password") for errors the user
	// can act on; anything else is shown as the browser reported it.
	const translateError = (error: string) => {
		const id = error.replace(/^Error: /, "");
		return id in intl.messages ? intl.formatMessage({ id }) : error;
	};
	const [first] = item.results;
	const downloadLabel = intl.formatMessage({ id: "queue.download" });

	const downloadAll = async () => {
		downloadBlob(
			await createZip(item.results),
			`${stripExtension(item.file.name)}.zip`,
		);
	};

	return (
		<li className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-surface-secondary">
			<div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded bg-default">
				<Preview item={item} />
			</div>
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<p className="truncate font-medium text-sm">
					{item.results.length === 1 && first ? first.name : item.file.name}
				</p>
				{item.status === "done" ? (
					<span className="flex flex-wrap gap-x-2">
						<SizeChange
							before={item.file.size}
							after={totalSize(item)}
							comparable={sizesComparable}
						/>
						{item.results.length > 1 && (
							<span className="font-mono text-accent-soft-foreground text-xs">
								<FormattedMessage
									id="queue.outputs"
									values={{ count: item.results.length }}
								/>
							</span>
						)}
					</span>
				) : item.error ? (
					<p className="truncate text-danger text-xs">
						{translateError(item.error)}
					</p>
				) : (
					<span className="font-mono text-muted text-xs">
						{formatBytes(item.file.size)}
						{item.progress !== undefined &&
							` · ${intl.formatNumber(item.progress, { style: "percent" })}`}
					</span>
				)}
			</div>
			<Chip
				size="sm"
				variant="soft"
				color={STATUS_COLOR[item.status]}
				className="eyebrow hidden text-[0.625rem] sm:inline-flex"
			>
				<FormattedMessage id={`queue.status.${item.status}`} />
			</Chip>
			{(item.status === "queued" || item.status === "processing") && (
				<Button
					isIconOnly
					variant="ghost"
					size="sm"
					aria-label={intl.formatMessage({ id: "queue.cancel" })}
					onPress={() => onCancel(item)}
				>
					<X size={16} />
				</Button>
			)}
			{item.results.length === 1 && first?.blob.type.startsWith("text/") && (
				<CopyText blob={first.blob} />
			)}
			{item.results.length === 1 && first && (
				<a
					href={first.url}
					download={first.name}
					aria-label={downloadLabel}
					className={buttonVariants({
						variant: "outline",
						size: "sm",
						isIconOnly: true,
					})}
				>
					<Download size={16} />
				</a>
			)}
			{item.results.length > 1 && (
				<Button
					isIconOnly
					variant="outline"
					size="sm"
					aria-label={downloadLabel}
					onPress={downloadAll}
				>
					<Download size={16} />
				</Button>
			)}
		</li>
	);
}

export function FileQueue({
	items,
	onCancel,
	onClear,
	zipName,
	sizesComparable = true,
}: {
	items: BatchItem[];
	onCancel: (item: BatchItem) => void;
	onClear: () => void;
	zipName: string;
	// False when outputs are a different kind of file than the input, such as
	// PDF to Markdown, where a smaller result is not a saving.
	sizesComparable?: boolean;
}) {
	const intl = useIntl();
	const finished = items.filter((item) => item.status === "done");
	const settled = items.filter(
		(item) => item.status === "done" || item.status === "error",
	);
	const before = finished.reduce((sum, item) => sum + item.file.size, 0);
	const after = finished.reduce((sum, item) => sum + totalSize(item), 0);
	const underway = items.find((item) => item.status === "processing");

	if (items.length === 0) return null;

	const results = finished.flatMap((item) => item.results);

	const downloadZip = async () => {
		const zip = await createZip(results);
		downloadBlob(zip, zipName);
	};

	return (
		<section className="overflow-hidden rounded-xl border border-border bg-surface">
			<div className="flex flex-wrap items-center justify-between gap-4 border-separator border-b p-5">
				<div className="flex flex-col gap-1">
					<p className="eyebrow text-muted">
						<FormattedMessage id="queue.title" />
					</p>
					<p className="font-mono text-sm">
						<FormattedMessage
							id="queue.summary"
							values={{ done: finished.length, total: items.length }}
						/>
						{settled.length > finished.length && (
							<>
								<span className="text-muted">{" / "}</span>
								<span className="text-danger">
									<FormattedMessage
										id="queue.failed"
										values={{ count: settled.length - finished.length }}
									/>
								</span>
							</>
						)}
						{sizesComparable && after < before && (
							<>
								<span className="text-muted">{" / "}</span>
								<span className="text-accent-soft-foreground">
									<FormattedMessage
										id="queue.saved"
										values={{
											size: formatBytes(before - after),
											percent: intl.formatNumber((before - after) / before, {
												style: "percent",
												maximumFractionDigits: 0,
											}),
										}}
									/>
								</span>
							</>
						)}
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<Button
						variant="ghost"
						size="sm"
						onPress={onClear}
						isDisabled={settled.length === 0}
					>
						<Trash2 size={16} />
						<FormattedMessage id="queue.clear" />
					</Button>
					<ContinueWith
						files={results.map(
							(result) =>
								new File([result.blob], result.name, {
									type: result.blob.type,
								}),
						)}
					/>
					<Button
						variant="primary"
						size="sm"
						className="font-semibold"
						onPress={downloadZip}
						isDisabled={finished.length === 0}
					>
						<Archive size={16} />
						<FormattedMessage id="queue.downloadZip" />
					</Button>
				</div>
			</div>
			<ProgressBar
				aria-label={intl.formatMessage({ id: "queue.title" })}
				value={settled.length + (underway?.progress ?? 0)}
				maxValue={items.length}
				size="sm"
			>
				<ProgressBar.Track className="rounded-none">
					<ProgressBar.Fill className="rounded-none" />
				</ProgressBar.Track>
			</ProgressBar>
			<ul className="flex max-h-[32rem] flex-col divide-y divide-separator overflow-y-auto">
				{items.map((item) => (
					<QueueRow
						key={item.id}
						item={item}
						onCancel={onCancel}
						sizesComparable={sizesComparable}
					/>
				))}
			</ul>
		</section>
	);
}
