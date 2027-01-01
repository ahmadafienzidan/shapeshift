import {
	Button,
	Label,
	ProgressBar,
	ToggleButton,
	ToggleButtonGroup,
} from "@heroui/react";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { CopyButton } from "../components/CopyButton";
import { FormatPicker, RangeSlider } from "../components/Options";
import { ToolPage } from "../components/ToolPage";
import {
	CHARACTER_SETS,
	type CharacterSet,
	entropyBits,
	generatePassword,
	type PasswordOptions,
	strengthOf,
} from "../lib/password";
import { PASSWORD_TOOL } from "../tools";

const STRENGTH_COLOR = {
	weak: "danger",
	fair: "warning",
	strong: "success",
	excellent: "success",
} as const;

const STRENGTH_TEXT = {
	weak: "text-danger",
	fair: "text-warning",
	strong: "text-success",
	excellent: "text-success",
};

// Digits and symbols are tinted so the password is easier to read out or type.
function ColoredPassword({ password }: { password: string }) {
	return password.split(/(\d+|[^a-z\d]+)/i).map((part, index) => (
		<span
			// biome-ignore lint/suspicious/noArrayIndexKey: parts of a fixed string
			key={index}
			className={
				/^\d/.test(part)
					? "text-(--syntax-number)"
					: /^[a-z]/i.test(part)
						? ""
						: "text-(--syntax-literal)"
			}
		>
			{part}
		</span>
	));
}

function Passwords({
	options,
	count,
}: {
	options: PasswordOptions;
	count: number;
}) {
	const intl = useIntl();
	const generate = () =>
		Array.from({ length: count }, () => generatePassword(options));
	const [passwords, setPasswords] = useState(generate);
	const bits = entropyBits(options);
	const strength = strengthOf(bits);

	return (
		<section className="overflow-hidden rounded-xl border border-border bg-surface">
			<div className="flex flex-wrap items-center justify-between gap-3 border-separator border-b p-4">
				<p className="eyebrow text-muted">
					<FormattedMessage id="password.result" values={{ count }} />
				</p>
				<div className="flex gap-2">
					{count > 1 && (
						<CopyButton text={passwords.join("\n")} variant="outline" />
					)}
					<Button
						variant="primary"
						size="sm"
						className="font-semibold"
						onPress={() => setPasswords(generate())}
					>
						<RefreshCw size={14} />
						<FormattedMessage id="password.generate" />
					</Button>
				</div>
			</div>
			<ul className="flex max-h-[32rem] flex-col divide-y divide-separator overflow-y-auto">
				{passwords.map((password, index) => (
					<li
						// biome-ignore lint/suspicious/noArrayIndexKey: short PINs can repeat
						key={index}
						className={`flex items-center justify-between gap-3 px-4 ${count === 1 ? "py-8" : "py-2"}`}
					>
						<code
							className={`min-w-0 break-all font-mono ${count === 1 ? "text-2xl sm:text-3xl" : "text-sm"}`}
						>
							<ColoredPassword password={password} />
						</code>
						<CopyButton text={password} />
					</li>
				))}
			</ul>
			<div className="flex flex-col gap-2 border-separator border-t bg-surface-secondary p-4">
				<div className="flex items-center justify-between gap-3 text-sm">
					<span className={`font-semibold ${STRENGTH_TEXT[strength]}`}>
						<FormattedMessage id={`password.strength.${strength}`} />
					</span>
					<span className="font-mono text-muted text-xs">
						<FormattedMessage
							id="password.bits"
							values={{ bits: Math.round(bits) }}
						/>
					</span>
				</div>
				<ProgressBar
					aria-label={intl.formatMessage({ id: "password.strength" })}
					value={Math.min(bits, 128)}
					maxValue={128}
					size="sm"
					color={STRENGTH_COLOR[strength]}
				>
					<ProgressBar.Track>
						<ProgressBar.Fill />
					</ProgressBar.Track>
				</ProgressBar>
			</div>
		</section>
	);
}

export function PasswordPage() {
	const intl = useIntl();
	const t = (id: string) => intl.formatMessage({ id });
	const [kind, setKind] = useState<PasswordOptions["kind"]>("random");
	const [length, setLength] = useState(20);
	const [sets, setSets] = useState<CharacterSet[]>(
		CHARACTER_SETS.map(({ id }) => id),
	);
	const [avoidLookalikes, setAvoidLookalikes] = useState(false);
	const [words, setWords] = useState(4);
	const [pinLength, setPinLength] = useState(6);
	const [count, setCount] = useState("1");

	const options: PasswordOptions =
		kind === "random"
			? { kind, length, sets, avoidLookalikes }
			: kind === "pronounceable"
				? { kind, words }
				: { kind, length: pinLength };

	return (
		<ToolPage
			tool={PASSWORD_TOOL}
			options={
				<>
					<FormatPicker
						labelId="password.kind"
						value={kind}
						onChange={setKind}
						options={[
							{ id: "random", label: t("password.kind.random") },
							{ id: "pronounceable", label: t("password.kind.pronounceable") },
							{ id: "pin", label: t("password.kind.pin") },
						]}
					/>
					<p className="text-muted text-xs">
						<FormattedMessage id={`password.kind.${kind}.hint`} />
					</p>
					{kind === "random" && (
						<>
							<RangeSlider
								labelId="password.length"
								value={length}
								onChange={setLength}
								min={8}
								max={64}
								unit={t("password.characters")}
							/>
							<div className="flex flex-col gap-2">
								<Label>
									<FormattedMessage id="password.sets" />
								</Label>
								<ToggleButtonGroup
									fullWidth
									selectionMode="multiple"
									disallowEmptySelection
									selectedKeys={new Set(sets)}
									onSelectionChange={(keys) =>
										setSets([...keys] as CharacterSet[])
									}
									aria-label={t("password.sets")}
								>
									{CHARACTER_SETS.map((set) => (
										<ToggleButton
											key={set.id}
											id={set.id}
											className="min-w-0 px-1 font-mono text-xs"
										>
											{set.label}
										</ToggleButton>
									))}
								</ToggleButtonGroup>
							</div>
							<ToggleButton
								isSelected={avoidLookalikes}
								onChange={setAvoidLookalikes}
							>
								<FormattedMessage id="password.lookalikes" />
							</ToggleButton>
						</>
					)}
					{kind === "pronounceable" && (
						<RangeSlider
							labelId="password.length"
							value={words}
							onChange={setWords}
							min={2}
							max={8}
							unit={t("password.words")}
						/>
					)}
					{kind === "pin" && (
						<RangeSlider
							labelId="password.length"
							value={pinLength}
							onChange={setPinLength}
							min={4}
							max={12}
							unit={t("password.digits")}
						/>
					)}
					<FormatPicker
						labelId="password.count"
						value={count}
						onChange={setCount}
						options={["1", "5", "10", "25"].map((id) => ({ id, label: id }))}
					/>
				</>
			}
		>
			<Passwords
				key={`${JSON.stringify(options)}-${count}`}
				options={options}
				count={Number(count)}
			/>
			<p className="text-muted text-xs">
				<FormattedMessage id="password.note" />
			</p>
		</ToolPage>
	);
}
