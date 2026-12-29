'use client';

/**
 * Spatial field widget nodes → `@constructive-io/ui` spatial input controls.
 *
 * Kept in a dedicated module so hosts and registries can compose or override
 * spatial inputs independently of the core text/select widgets.
 */

import {
	AnchorPointField,
	CameraAngleField,
	Dimensions3DField,
	ElevationProfileField,
	FloorPlanField,
	LightDirectionField,
	Rotation3DField,
	RouteField,
	type AnchorPointValue,
	type CameraAngleValue,
	type DimensionUnit,
	type Dimensions3DValue,
	type ElevationProfileValue,
	type ElevationSample,
	type FloorPlanValue,
	type FloorPlanZone,
	type LightDirectionValue,
	type Rotation3DValue,
	type RouteValue,
} from '@constructive-io/ui/spatial-inputs';
import type { BlockProps } from 'blocks-renderer';

import { FieldShell, useNodeField } from './field';

function asObject<T extends object>(value: unknown): T | null {
	return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as T) : null;
}

export function FloorPlanFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const zones = Array.isArray(props.zones) ? (props.zones as FloorPlanZone[]) : undefined;
	const viewBox = typeof props.viewBox === 'string' ? props.viewBox : undefined;
	const allowPin = typeof props.allowPin === 'boolean' ? props.allowPin : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<FloorPlanField
				id={field.id}
				name={field.name}
				value={asObject<FloorPlanValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
				{...(zones ? { zones } : {})}
				{...(viewBox ? { viewBox } : {})}
				{...(allowPin !== undefined ? { allowPin } : {})}
			/>
		</FieldShell>
	);
}

export function RouteFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const maxWaypoints = typeof props.maxWaypoints === 'number' ? props.maxWaypoints : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RouteField
				id={field.id}
				name={field.name}
				value={asObject<RouteValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
				{...(maxWaypoints !== undefined ? { maxWaypoints } : {})}
			/>
		</FieldShell>
	);
}

export function Rotation3DFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const min = typeof props.min === 'number' ? props.min : undefined;
	const max = typeof props.max === 'number' ? props.max : undefined;
	const step = typeof props.step === 'number' ? props.step : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<Rotation3DField
				id={field.id}
				name={field.name}
				value={asObject<Rotation3DValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
				{...(min !== undefined ? { min } : {})}
				{...(max !== undefined ? { max } : {})}
				{...(step !== undefined ? { step } : {})}
			/>
		</FieldShell>
	);
}

export function LightDirectionFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<LightDirectionField
				id={field.id}
				name={field.name}
				value={asObject<LightDirectionValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
			/>
		</FieldShell>
	);
}

export function AnchorPointFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const value = typeof field.value === 'string' ? (field.value as AnchorPointValue) : null;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AnchorPointField
				id={field.id}
				name={field.name}
				value={value}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
			/>
		</FieldShell>
	);
}

export function Dimensions3DFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const unit = typeof props.unit === 'string' ? (props.unit as DimensionUnit) : undefined;
	const min = typeof props.min === 'number' ? props.min : undefined;
	const max = typeof props.max === 'number' ? props.max : undefined;
	const step = typeof props.step === 'number' ? props.step : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<Dimensions3DField
				id={field.id}
				name={field.name}
				value={asObject<Dimensions3DValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
				{...(unit ? { unit } : {})}
				{...(min !== undefined ? { min } : {})}
				{...(max !== undefined ? { max } : {})}
				{...(step !== undefined ? { step } : {})}
			/>
		</FieldShell>
	);
}

export function CameraAngleFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const minFov = typeof props.minFov === 'number' ? props.minFov : undefined;
	const maxFov = typeof props.maxFov === 'number' ? props.maxFov : undefined;
	const allowHeading = typeof props.allowHeading === 'boolean' ? props.allowHeading : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CameraAngleField
				id={field.id}
				name={field.name}
				value={asObject<CameraAngleValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
				{...(minFov !== undefined ? { minFov } : {})}
				{...(maxFov !== undefined ? { maxFov } : {})}
				{...(allowHeading !== undefined ? { allowHeading } : {})}
			/>
		</FieldShell>
	);
}

export function ElevationProfileFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const samples = Array.isArray(props.samples) ? (props.samples as ElevationSample[]) : undefined;
	const distanceUnit = typeof props.distanceUnit === 'string' ? props.distanceUnit : undefined;
	const elevationUnit = typeof props.elevationUnit === 'string' ? props.elevationUnit : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ElevationProfileField
				id={field.id}
				name={field.name}
				value={asObject<ElevationProfileValue>(field.value)}
				onChange={(next) => {
					if (!field.readOnly) field.setValue(next);
				}}
				disabled={field.disabled || field.readOnly}
				{...(samples ? { samples } : {})}
				{...(distanceUnit ? { distanceUnit } : {})}
				{...(elevationUnit ? { elevationUnit } : {})}
			/>
		</FieldShell>
	);
}
