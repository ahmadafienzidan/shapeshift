import { useState } from "react";

export type Output = { file: File; url: string };

// A finished file along with the address it can be downloaded from.
export function useOutput() {
	const [output, setOutput] = useState<Output>();
	const replace = (file?: File) => {
		if (output) URL.revokeObjectURL(output.url);
		setOutput(file && { file, url: URL.createObjectURL(file) });
	};
	return [output, replace] as const;
}
