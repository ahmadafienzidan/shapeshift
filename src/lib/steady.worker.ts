// Shared windows and turned phones change the size of the picture, but players
// expect one size. Browsers also only send a picture when something moves, while
// a recording needs one right when it starts, or its sound comes too late. So
// this fits every picture into the size of the first, and repeats the last one
// at the start and whenever nothing moves. It goes on until it is terminated.

const REPEAT_AFTER = 100;

type Pictures = {
	readable: ReadableStream<VideoFrame>;
	writable: WritableStream<VideoFrame>;
	// How long the size has to stay the same before the recording can start.
	settle: number;
};

let steady: WritableStreamDefaultWriter<VideoFrame>;
let last: VideoFrame;
let received = 0;
let sent = 0;
// Made when the recording starts, in the size that it keeps.
let canvas: OffscreenCanvas | undefined;

function send(picture: VideoFrame) {
	sent = performance.now();
	return steady.write(picture);
}

function redraw(target: OffscreenCanvas, timestamp: number): VideoFrame {
	const scale = Math.min(
		target.width / last.displayWidth,
		target.height / last.displayHeight,
	);
	const width = last.displayWidth * scale;
	const height = last.displayHeight * scale;
	const context = target.getContext("2d", {
		alpha: false,
	}) as OffscreenCanvasRenderingContext2D;
	context.fillRect(0, 0, target.width, target.height);
	context.drawImage(
		last,
		(target.width - width) / 2,
		(target.height - height) / 2,
		width,
		height,
	);
	return new VideoFrame(target, { timestamp });
}

// Drawn anew, because encoders stall when they get the same picture ten times.
function repeat() {
	const now = performance.now();
	if (!canvas || now - sent < REPEAT_AFTER) return;
	void send(redraw(canvas, last.timestamp + (now - received) * 1000));
}

async function follow({ readable, writable, settle }: Pictures) {
	const pictures = readable.getReader();
	steady = writable.getWriter();
	let settled: ReturnType<typeof setTimeout> | undefined;
	setInterval(repeat, REPEAT_AFTER);

	for (;;) {
		const { done, value } = await pictures.read();
		if (done) return;
		const resized =
			value.displayWidth !== last?.displayWidth ||
			value.displayHeight !== last?.displayHeight;
		last?.close();
		last = value;
		received = performance.now();
		if (!canvas) {
			if (!resized) continue;
			clearTimeout(settled);
			settled = setTimeout(() => self.postMessage("ready"), settle);
			continue;
		}
		const fits =
			last.displayWidth === canvas.width &&
			last.displayHeight === canvas.height;
		await send(fits ? last.clone() : redraw(canvas, last.timestamp));
	}
}

self.onmessage = ({ data }: MessageEvent<Pictures | "start">) => {
	if (data !== "start") return void follow(data);
	canvas = new OffscreenCanvas(last.displayWidth, last.displayHeight);
	repeat();
};
