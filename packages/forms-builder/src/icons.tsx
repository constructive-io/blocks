'use client';

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 15, className, children, ...rest }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			height={size}
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth={1.75}
			viewBox="0 0 24 24"
			width={size}
			{...rest}
		>
			{children}
		</svg>
	);
}

export function SearchIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<circle cx="11" cy="11" r="7" />
			<path d="m20 20-3.5-3.5" />
		</Svg>
	);
}

export function PlusIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 5v14M5 12h14" />
		</Svg>
	);
}

export function TrashIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
		</Svg>
	);
}

export function CopyIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<rect height="13" rx="2" width="13" x="9" y="9" />
			<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
		</Svg>
	);
}

export function ArrowUpIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 19V5M5 12l7-7 7 7" />
		</Svg>
	);
}

export function ArrowDownIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 5v14M5 12l7 7 7-7" />
		</Svg>
	);
}

export function GripIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<circle cx="9" cy="6" r="1" fill="currentColor" stroke="none" />
			<circle cx="15" cy="6" r="1" fill="currentColor" stroke="none" />
			<circle cx="9" cy="12" r="1" fill="currentColor" stroke="none" />
			<circle cx="15" cy="12" r="1" fill="currentColor" stroke="none" />
			<circle cx="9" cy="18" r="1" fill="currentColor" stroke="none" />
			<circle cx="15" cy="18" r="1" fill="currentColor" stroke="none" />
		</Svg>
	);
}

export function UndoIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M9 14 4 9l5-5" />
			<path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
		</Svg>
	);
}

export function RedoIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="m15 14 5-5-5-5" />
			<path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
		</Svg>
	);
}

export function TableIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<rect height="18" rx="2" width="18" x="3" y="3" />
			<path d="M3 9h18M3 15h18M9 3v18" />
		</Svg>
	);
}

export function LayoutIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<rect height="18" rx="2" width="18" x="3" y="3" />
			<path d="M3 9h18M12 9v12" />
		</Svg>
	);
}

export function EyeIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
			<circle cx="12" cy="12" r="3" />
		</Svg>
	);
}

export function CodeIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="m8 18-6-6 6-6M16 6l6 6-6 6" />
		</Svg>
	);
}

export function SlidersIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4" />
		</Svg>
	);
}

export function CheckIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M20 6 9 17l-5-5" />
		</Svg>
	);
}

export function DatabaseIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<ellipse cx="12" cy="5" rx="8" ry="3" />
			<path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
			<path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
		</Svg>
	);
}

export function SparkleRuleIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a9 9 0 0 1-9 9" />
		</Svg>
	);
}

export function LinkIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
			<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
		</Svg>
	);
}

export function GlobeIcon(props: IconProps) {
	return (
		<Svg {...props}>
			<circle cx="12" cy="12" r="9" />
			<path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
		</Svg>
	);
}
