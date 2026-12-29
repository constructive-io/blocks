export const THREE_D_MIME_TYPES = ['model/gltf-binary', 'model/gltf+json', 'model/obj', 'model/stl'] as const;
export const THREE_D_EXTENSIONS = ['glb', 'gltf', 'obj', 'stl'] as const;

export function extensionOf(filename: string | undefined) {
	const path = filename?.trim().split(/[?#]/, 1)[0].replace(/^(?:[a-z][a-z\d+.-]*:)?\/\/[^/]+/i, '');
	return /\.([^./\\]+)$/.exec(path ?? '')?.[1].toLowerCase();
}

export function formatOf(mimeType?: string, ...filenames: Array<string | undefined>) {
	const mimeIndex = THREE_D_MIME_TYPES.findIndex((type) => type === mimeType?.split(';', 1)[0].trim().toLowerCase());
	if (mimeIndex !== -1) return THREE_D_EXTENSIONS[mimeIndex];
	for (const filename of filenames) {
		const extension = extensionOf(filename);
		const format = THREE_D_EXTENSIONS.find((candidate) => candidate === extension);
		if (format) return format;
	}
}
