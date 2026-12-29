import { createReactFormFieldRegistry, defineReactFormField, type ReactFormFieldPlugin } from 'blocks-renderer';
import { MapPin } from 'lucide-react';

import { postgisGeometryPickerField } from './geometry-field';
import { GeometryPickerBlock } from './geometry-picker';

export const postgisGeometryPickerReactField = defineReactFormField({
	...postgisGeometryPickerField,
	component: GeometryPickerBlock,
	palette: {
		label: 'Geometry picker',
		description: 'Edit GeoJSON geometries and latitude/longitude pairs.',
		icon: MapPin,
		category: 'field',
		keywords: ['postgis', 'geometry', 'geography', 'geojson', 'map', 'coordinates', 'location'],
	},
});

export const postgisFormFieldPlugin: ReactFormFieldPlugin = {
	name: 'postgis',
	fields: [postgisGeometryPickerReactField],
};

export function createPostgisFormFieldRegistry() {
	return createReactFormFieldRegistry([postgisFormFieldPlugin]);
}

export const postgisFormFieldRegistry = createPostgisFormFieldRegistry();
