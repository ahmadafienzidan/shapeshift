import { ToggleButton } from "@heroui/react";
import { Pin } from "lucide-react";
import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useFavorites } from "../lib/favorites";
import { TOOLS, type Tool } from "../tools";
import { Eyebrow } from "./Eyebrow";
import { PageMeta } from "./PageMeta";

function PinButton({ tool }: { tool: Tool }) {
	const { favorites, toggle } = useFavorites();
	const pinned = favorites.includes(tool);
	return (
		<ToggleButton
			size="sm"
			isSelected={pinned}
			onChange={() => toggle(tool)}
			className="shrink-0"
		>
			<Pin size={14} className={pinned ? "fill-current" : ""} />
			<FormattedMessage id={pinned ? "tool.pinned" : "tool.pin"} />
		</ToggleButton>
	);
}

export function ToolPage({
	tool,
	toolbar,
	options,
	optionsHint,
	children,
}: {
	tool: Tool;
	toolbar?: ReactNode;
	options?: ReactNode;
	optionsHint?: string;
	children: ReactNode;
}) {
	return (
		<div className="flex flex-col gap-8">
			<PageMeta page={tool.id} />
			<header className="flex flex-col gap-3 border-separator border-b pb-8">
				<div className="flex min-h-9 items-center justify-between gap-3">
					<Eyebrow dot>
						<FormattedMessage id="tool.eyebrow" />
					</Eyebrow>
					{TOOLS.includes(tool) && <PinButton tool={tool} />}
				</div>
				<div className="flex items-center gap-4">
					<div
						className={`grid size-12 shrink-0 place-items-center rounded ${tool.tile}`}
					>
						<tool.icon size={22} />
					</div>
					<h1 className="headline text-4xl sm:text-6xl">
						<FormattedMessage id={`tool.${tool.id}.name`} />
					</h1>
				</div>
				<p className="max-w-2xl text-muted">
					<FormattedMessage id={`tool.${tool.id}.description`} />
				</p>
			</header>

			{toolbar}

			{options ? (
				<div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
					<div className="order-2 flex min-w-0 flex-col gap-6 xl:order-1">
						{children}
					</div>
					<aside className="order-1 flex h-fit flex-col rounded-xl border border-border bg-surface xl:sticky xl:top-6 xl:order-2">
						<div className="flex flex-col gap-1 border-separator border-b p-5">
							<p className="eyebrow text-muted">
								<FormattedMessage id="options.title" />
							</p>
							{optionsHint && (
								<p className="text-muted text-xs">
									<FormattedMessage id={optionsHint} />
								</p>
							)}
						</div>
						<div className="flex flex-col gap-6 p-5">{options}</div>
					</aside>
				</div>
			) : (
				<div className="flex flex-col gap-6">{children}</div>
			)}
		</div>
	);
}
