export type Range = { start: number; end: number };

// Selections sit on hundredths of a second, except for an end that is the end
// of the clip. Rounding goes inwards, so that no picture from just outside the
// selection slips in.
export const STEP = 0.01;

const SHORTEST = 0.1;

const roundUp = (time: number) => Math.ceil(time * 100 - 1e-6) / 100;
const roundDown = (time: number) => Math.floor(time * 100 + 1e-6) / 100;

// The furthest a slider over the clip can go.
export const lastStep = roundDown;

const endAt = (time: number, duration: number) =>
	time >= lastStep(duration) ? duration : roundDown(time);

// Moves one end of a selection. Moving it past the other end makes the
// selection run to the edge of the clip instead of turning it around.
export function withStart(
	{ end }: Range,
	time: number,
	duration: number,
): Range {
	const start = roundUp(Math.min(time, duration - SHORTEST));
	return { start, end: start <= end - SHORTEST ? end : duration };
}

export function withEnd(
	{ start }: Range,
	time: number,
	duration: number,
): Range {
	const end = endAt(Math.max(time, SHORTEST), duration);
	return { start: start <= end - SHORTEST ? start : 0, end };
}

// Takes what a slider with a handle on each end reports. Handles stop where
// they meet.
export function dragged(
	range: Range,
	[start = 0, end = 0]: number[],
	duration: number,
): Range {
	return start === range.start
		? { start, end: endAt(Math.max(end, start + SHORTEST), duration) }
		: {
				start: Math.min(start, roundDown(range.end - SHORTEST)),
				end: range.end,
			};
}
