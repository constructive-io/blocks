import type { TableSchemaArtifact } from '@constructive-io/tabular-import';
import { z } from 'zod';

const cell = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const fieldProfile = z.object({
	missing: z.number(),
	distinct: z.number(),
	top: z.array(cell).optional(),
});
const artifactSchema = z.object({
	version: z.literal(1),
	datapackage: z.object({
		name: z.string(),
		resources: z.array(z.object({
			name: z.string(),
			title: z.string(),
			type: z.literal('table'),
			dialect: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
			schema: z.object({
				fields: z.array(z.object({
					name: z.string(),
					title: z.string().optional(),
					type: z.enum(['string', 'integer', 'number', 'boolean', 'date', 'datetime', 'time', 'any']),
					constraints: z.object({ required: z.boolean().optional(), unique: z.boolean().optional() }).optional(),
				})),
				missingValues: z.array(z.string()).optional(),
			}),
		})).min(1),
	}),
	profile: z.record(z.string(), z.object({
		row_count: z.number(),
		row_count_exact: z.boolean().optional(),
		sampled_rows: z.number().optional(),
		preview: z.array(z.array(cell)).optional(),
		fields: z.record(z.string(), fieldProfile),
	})),
});

export function readTableSchema(text: string): TableSchemaArtifact | null {
	try {
		const result = artifactSchema.safeParse(JSON.parse(text));
		return result.success ? result.data : null;
	} catch {
		return null;
	}
}
