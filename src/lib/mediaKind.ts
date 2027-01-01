// Kept apart from media.ts so file pickers can recognize videos and sound
// without loading the codecs.
export const VIDEO_KIND = {
	accept: ["video/*", ".mkv"],
	matches: (file: File) =>
		/^video\/(mp4|quicktime|webm|x-m4v|x-matroska|matroska)$/.test(file.type) ||
		/\.(mp4|m4v|mov|webm|mkv)$/i.test(file.name),
	formats: "MP4, MOV, WEBM, MKV",
};

export const AUDIO_KIND = {
	accept: ["audio/*", ".flac", ".opus"],
	matches: (file: File) =>
		/^audio\/((x-)?(mpeg|mp3|mp4|m4a|aac|wav|ogg|opus|flac)|webm|vnd\.wave)\b/.test(
			file.type,
		) || /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i.test(file.name),
	formats: "MP3, M4A, WAV, OGG, FLAC",
};

export const MEDIA_KIND = {
	accept: [...VIDEO_KIND.accept, ...AUDIO_KIND.accept],
	matches: (file: File) => VIDEO_KIND.matches(file) || AUDIO_KIND.matches(file),
	formats: `${VIDEO_KIND.formats}, ${AUDIO_KIND.formats}`,
};
