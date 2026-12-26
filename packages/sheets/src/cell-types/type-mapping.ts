import { ENHANCED_TYPES, MEDIA_TYPES, STRUCTURED_DATA_TYPES } from './cell-type-groups';
import type { CellType } from './types';

export function isStructuredDataType(cellType: CellType): boolean {
	return STRUCTURED_DATA_TYPES.has(cellType);
}

export function isMediaType(cellType: CellType): boolean {
	return MEDIA_TYPES.has(cellType);
}

export function isEnhancedType(cellType: CellType): boolean {
	return ENHANCED_TYPES.has(cellType);
}
