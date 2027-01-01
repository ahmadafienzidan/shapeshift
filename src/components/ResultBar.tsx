import { Button, ProgressBar } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { Download, FileCheck, X } from "lucide-react";
import type { ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { formatBytes } from "../lib/files";
import type { Output } from "../lib/useOutput";
import { ContinueWith } from "./ContinueWith";

export function Progress({ value }: { value: number }) {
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

// The bottom of a tool that makes one file: the button that makes it, then how
// far along it is, then the file.
export function ResultBar({
	output,
	badge,
	progress,
	onCancel,
	error,
	children,
}: {
	output?: Output;
	badge?: ReactNode;
	progress?: number;
	onCancel?: () => void;
	error?: string;
	children: ReactNode;
}) {
	const intl = useIntl();
	return (
		<>
			{progress !== undefined && <Progress value={progress} />}
			<div className="flex flex-wrap items-center justify-between gap-4 border-separator border-t bg-surface-secondary p-5">
				<div className="flex min-w-0 flex-1 items-center gap-3">
					{progress !== undefined && (
						<p className="font-mono text-muted text-sm">
							<FormattedMessage id="queue.status.processing" />{" "}
							{intl.formatNumber(progress, { style: "percent" })}
						</p>
					)}
					{output && (
						<>
							<FileCheck size={20} className="shrink-0 text-success" />
							<div className="flex min-w-0 flex-col">
								<p className="truncate font-medium text-sm">
									{output.file.name}
								</p>
								<span className="font-mono text-muted text-xs">
									{formatBytes(output.file.size)}
								</span>
							</div>
							{badge}
						</>
					)}
					{error && <p className="text-danger text-sm">{error}</p>}
				</div>
				<div className="flex flex-wrap gap-2">
					{progress !== undefined && onCancel ? (
						<Button variant="outline" onPress={onCancel}>
							<X size={16} />
							<FormattedMessage id="queue.cancel" />
						</Button>
					) : (
						children
					)}
					{output && <ContinueWith files={[output.file]} />}
					{output && (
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
					)}
				</div>
			</div>
		</>
	);
}
