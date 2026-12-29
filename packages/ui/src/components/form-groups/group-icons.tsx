import {
	Building2,
	Calendar,
	CreditCard,
	FileText,
	Link,
	List,
	Lock,
	Mail,
	MapPin,
	Package,
	Palette,
	Phone,
	Settings,
	ShieldCheck,
	Truck,
	User,
	Users,
	type LucideIcon,
} from 'lucide-react';

const ICONS = {
	building: Building2,
	calendar: Calendar,
	'credit-card': CreditCard,
	document: FileText,
	link: Link,
	list: List,
	lock: Lock,
	mail: Mail,
	'map-pin': MapPin,
	package: Package,
	palette: Palette,
	phone: Phone,
	settings: Settings,
	shield: ShieldCheck,
	truck: Truck,
	user: User,
	users: Users,
} satisfies Record<string, LucideIcon>;

/** Icons a group can name in data, where a React element is not possible. */
export type FormGroupIconName = keyof typeof ICONS;

export const FORM_GROUP_ICON_NAMES = Object.keys(ICONS) as FormGroupIconName[];

export function isFormGroupIconName(value: unknown): value is FormGroupIconName {
	return typeof value === 'string' && Object.hasOwn(ICONS, value);
}

export function FormGroupIcon({ name, className }: { name: FormGroupIconName; className?: string }) {
	const Icon = ICONS[name];
	return <Icon aria-hidden="true" className={className} />;
}
