import type { MimeFileMeta, MimeRendererDefinition, MimeRendererRegistry } from './types';

const extensionOf = (value: string) => value.trim().toLowerCase().replace(/^\./, '');
export const normalizeMimeType = (value: string | undefined) => value?.split(';', 1)[0].trim().toLowerCase() || undefined;

function normalizedMeta(meta: MimeFileMeta): MimeFileMeta {
	const filename = meta.filename ?? meta.file?.filename;
	const extension = meta.extension ?? /\.([^./\\]+)$/.exec(filename ?? '')?.[1];
	return {
		...meta,
		mimeType: normalizeMimeType(meta.mimeType ?? meta.file?.mimeType),
		filename,
		extension: extension === undefined ? undefined : extensionOf(extension),
		size: meta.size ?? meta.file?.size,
	};
}

function specificity(definition: MimeRendererDefinition, meta: MimeFileMeta): number {
	const mime = meta.mimeType;
	if (mime?.includes('/')) {
		const patterns = definition.mimeTypes.map(normalizeMimeType);
		if (!mime.includes('*') && patterns.includes(mime)) return 5;
		if (mime !== '*/*' && patterns.includes(`${mime.split('/', 1)[0]}/*`)) return 4;
		if (patterns.includes('*/*')) return 3;
	}
	if (meta.extension && definition.extensions?.some((ext) => extensionOf(ext) === meta.extension)) return 2;
	return definition.match?.(meta) ? 1 : 0;
}

export function defineMimeRenderer(def: MimeRendererDefinition): MimeRendererDefinition {
	return def;
}

export function createMimeRendererRegistry(defs: MimeRendererDefinition[] = []): MimeRendererRegistry {
	const definitions = new Map<string, MimeRendererDefinition>();
	const register = (def: MimeRendererDefinition) => {
		definitions.delete(def.id);
		definitions.set(def.id, def);
	};
	defs.forEach(register);
	return {
		register,
		get: (id) => definitions.get(id),
		list: () => [...definitions.values()],
		resolve(meta, { requireEdit = false } = {}) {
			const normalized = normalizedMeta(meta);
			let best: MimeRendererDefinition | undefined;
			let bestSpecificity = 0;
			let bestPriority = -Infinity;
			for (const definition of definitions.values()) {
				if (requireEdit ? !definition.capabilities.edit : !definition.capabilities.view) continue;
				const rank = specificity(definition, normalized);
				const priority = Number.isNaN(definition.priority) ? 0 : (definition.priority ?? 0);
				if (rank && (rank > bestSpecificity || (rank === bestSpecificity && priority >= bestPriority))) {
					best = definition;
					bestSpecificity = rank;
					bestPriority = priority;
				}
			}
			return best;
		},
	};
}

export function mergeMimeRegistries(...registries: Array<MimeRendererRegistry | undefined>): MimeRendererRegistry {
	return createMimeRendererRegistry(registries.flatMap((registry) => registry?.list() ?? []));
}
