import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import {
	AnchorPointField,
	CameraAngleField,
	DEFAULT_ANCHOR_POINT_VALUE,
	DEFAULT_CAMERA_ANGLE_VALUE,
	DEFAULT_DIMENSIONS_3D_VALUE,
	DEFAULT_ELEVATION_PROFILE_VALUE,
	DEFAULT_FLOOR_PLAN_VALUE,
	DEFAULT_LIGHT_DIRECTION_VALUE,
	DEFAULT_ROTATION_3D_VALUE,
	DEFAULT_ROUTE_VALUE,
	Dimensions3DField,
	ElevationProfileField,
	FloorPlanField,
	LightDirectionField,
	Rotation3DField,
	RouteField,
	type AnchorPointValue,
	type CameraAngleValue,
	type Dimensions3DValue,
	type ElevationProfileValue,
	type FloorPlanValue,
	type LightDirectionValue,
	type Rotation3DValue,
	type RouteValue,
} from '../components/spatial-inputs';

function SpatialInputsShowcase({ dark = false }: { dark?: boolean }) {
	const [floorPlan, setFloorPlan] = useState<FloorPlanValue>(DEFAULT_FLOOR_PLAN_VALUE);
	const [route, setRoute] = useState<RouteValue>(DEFAULT_ROUTE_VALUE);
	const [rotation, setRotation] = useState<Rotation3DValue>(DEFAULT_ROTATION_3D_VALUE);
	const [light, setLight] = useState<LightDirectionValue>(DEFAULT_LIGHT_DIRECTION_VALUE);
	const [anchor, setAnchor] = useState<AnchorPointValue>(DEFAULT_ANCHOR_POINT_VALUE);
	const [dimensions, setDimensions] = useState<Dimensions3DValue>(DEFAULT_DIMENSIONS_3D_VALUE);
	const [camera, setCamera] = useState<CameraAngleValue>(DEFAULT_CAMERA_ANGLE_VALUE);
	const [elevation, setElevation] = useState<ElevationProfileValue>(DEFAULT_ELEVATION_PROFILE_VALUE);

	return (
		<div className={dark ? 'dark' : undefined}>
			<div className="min-h-screen bg-background p-6 text-foreground sm:p-8">
				<div className="mx-auto max-w-5xl space-y-6">
					<header className="flex items-baseline justify-between border-b border-border pb-4">
						<div>
							<p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
								04 / Fields
							</p>
							<h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
								Spatial inputs
							</h1>
						</div>
						<span className="text-xs text-muted-foreground">
							{dark ? 'Dark theme' : 'Light theme'}
						</span>
					</header>

					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Floor plan</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{floorPlan.zoneId ?? 'none'}
								</span>
							</div>
							<FloorPlanField value={floorPlan} onChange={setFloorPlan} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Route</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{route.coordinates.length} waypoints
								</span>
							</div>
							<RouteField value={route} onChange={setRoute} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">3D rotation</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{rotation.x}° / {rotation.y}° / {rotation.z}°
								</span>
							</div>
							<Rotation3DField value={rotation} onChange={setRotation} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Light direction</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{light.angle}° · {light.elevation}° elev
								</span>
							</div>
							<LightDirectionField value={light} onChange={setLight} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Anchor point</h2>
								<span className="text-xs text-muted-foreground">{anchor}</span>
							</div>
							<AnchorPointField value={anchor} onChange={setAnchor} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Dimensions</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{dimensions.length} × {dimensions.width} × {dimensions.height} {dimensions.unit}
								</span>
							</div>
							<Dimensions3DField value={dimensions} onChange={setDimensions} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Camera angle</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{camera.fov}° FOV
								</span>
							</div>
							<CameraAngleField value={camera} onChange={setCamera} />
						</section>

						<section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-2xs">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold tracking-tight">Elevation</h2>
								<span className="text-xs text-muted-foreground tabular-nums">
									{elevation.distance} km · {elevation.elevation} m
								</span>
							</div>
							<ElevationProfileField value={elevation} onChange={setElevation} />
						</section>
					</div>
				</div>
			</div>
		</div>
	);
}

const meta: Meta<typeof SpatialInputsShowcase> = {
	title: 'Forms/SpatialInputs',
	component: SpatialInputsShowcase,
	parameters: {
		layout: 'fullscreen',
	},
};

export default meta;
type Story = StoryObj<typeof SpatialInputsShowcase>;

export const Light: Story = {
	args: {
		dark: false,
	},
};

export const Dark: Story = {
	args: {
		dark: true,
	},
};
