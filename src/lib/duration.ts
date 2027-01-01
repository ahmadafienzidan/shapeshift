// 83.5 → "1:23.5". Hours only appear when there are any.
export function formatDuration(seconds: number, decimals = 1): string {
	const scale = 10 ** decimals;
	const units = Math.round(seconds * scale);
	const hours = Math.floor(units / (3600 * scale));
	const minutes = Math.floor(units / (60 * scale)) % 60;
	const rest = ((units % (60 * scale)) / scale)
		.toFixed(decimals)
		.padStart(decimals ? decimals + 3 : 2, "0");
	return hours > 0
		? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
		: `${minutes}:${rest}`;
}

// Reads "83.5", "1:23.5", and "1:02:03", with a comma or a point.
export function parseDuration(text: string): number | undefined {
	const parts = text.trim().replace(",", ".").split(":");
	if (parts.length > 3) return undefined;
	if (!parts.every((part) => /^\d+(\.\d+)?$/.test(part))) return undefined;
	return parts.reduce((total, part) => total * 60 + Number(part), 0);
}
