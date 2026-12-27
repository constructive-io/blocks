import React, { useCallback, useEffect, useRef, useState } from 'react';

import { EditorFocusTrap } from './editor-focus-trap';
import { EditorFooter, EditorHeader, editorClear } from './editor-frame';
import { OVERLAY } from './overlay-presets';

const IPV4_RE = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
const IPV6_GROUP_RE = /^[0-9a-f]{1,4}$/i;

interface InetEditorProps {
	value: unknown;
	onFinishedEditing: (next?: unknown) => void;
	/** The field's readable name, shown as the title. */
	title?: string;
	/** The column takes no value, so Clear is offered. */
	nullable?: boolean;
}

function isValidIPv4(ip: string): boolean {
	return IPV4_RE.test(ip);
}

function isValidIPv6(ip: string): boolean {
	const halves = ip.split('::');
	if (halves.length > 2) return false;
	const groups = halves.flatMap((half) => (half ? half.split(':') : []));
	return groups.every((group) => IPV6_GROUP_RE.test(group)) && (halves.length === 2 ? groups.length < 8 : groups.length === 8);
}

function isValidCIDR(cidr: string): boolean {
	const parts = cidr.split('/');
	if (parts.length !== 2) return false;

	const [ip, prefix] = parts;
	if (!/^\d+$/.test(prefix)) return false;
	const prefixNum = Number(prefix);

	if (isValidIPv4(ip)) {
		return prefixNum >= 0 && prefixNum <= 32;
	} else if (isValidIPv6(ip)) {
		return prefixNum >= 0 && prefixNum <= 128;
	}

	return false;
}

function isValidInet(value: string): boolean {
	if (!value || typeof value !== 'string') return false;

	const trimmed = value.trim();

	if (trimmed.includes('/')) {
		return isValidCIDR(trimmed);
	}

	return isValidIPv4(trimmed) || isValidIPv6(trimmed);
}

function getInetType(value: string): string {
	if (!value) return '';

	const trimmed = value.trim();

	if (trimmed.includes('/')) {
		const [ip] = trimmed.split('/');
		if (isValidIPv4(ip)) return 'IPv4 Network';
		if (isValidIPv6(ip)) return 'IPv6 Network';
	} else {
		if (isValidIPv4(trimmed)) return 'IPv4 Address';
		if (isValidIPv6(trimmed)) return 'IPv6 Address';
	}

	return 'Invalid';
}

export const InetEditor: React.FC<InetEditorProps> = ({ value, onFinishedEditing, title = 'Network address', nullable = false }) => {
	const currentInetData = typeof value === 'string' ? value : '';
	const [editingValue, setEditingValue] = useState<string>(currentInetData);
	const keyContainerRef = useRef<HTMLDivElement>(null);
	const trimmed = editingValue.trim();
	const isValid = !trimmed || isValidInet(trimmed);
	const inetType = trimmed && isValid ? getInetType(trimmed) : null;
	const validationError = trimmed && !isValid ? 'Invalid IP address or CIDR' : null;

	const handleSave = useCallback(() => {
		if (isValid) onFinishedEditing(trimmed);
	}, [isValid, onFinishedEditing, trimmed]);

	const handleCancel = useCallback(() => {
		onFinishedEditing();
	}, [onFinishedEditing]);

	// Refs for native key handler
	const actionsRef = useRef({ handleSave, handleCancel });
	actionsRef.current = { handleSave, handleCancel };

	// Native DOM keydown listener — prevents Glide from intercepting keys in portal context
	useEffect(() => {
		const el = keyContainerRef.current;
		if (!el) return;
		const handler = (e: KeyboardEvent) => {
			const { handleSave, handleCancel } = actionsRef.current;

			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				handleCancel();
				return;
			}
			const modifier = e.metaKey || e.ctrlKey;
			if ((e.key === 'Enter' && (modifier || e.target instanceof HTMLInputElement)) || (e.key.toLowerCase() === 's' && modifier)) {
				e.preventDefault();
				e.stopPropagation();
				handleSave();
				return;
			}
		};
		el.addEventListener('keydown', handler);
		return () => el.removeEventListener('keydown', handler);
	}, []);

	return (
		<EditorFocusTrap
			onEscape={handleCancel}
			className={`bg-popover ${OVERLAY.sm} rounded-lg border p-2.5 shadow-lg`}
		>
			<div ref={keyContainerRef} className='flex flex-col gap-2'>
				<EditorHeader title={title} chip={inetType} className='px-1' />
				<input
					type='text'
					value={editingValue}
					onChange={(e) => setEditingValue(e.target.value)}
					aria-invalid={!isValid || undefined}
					placeholder='192.168.1.1 or 10.0.0.0/24'
					className='bg-muted/40 border-border/40 text-foreground w-full rounded-md border px-3 py-2 font-mono text-sm outline-none focus-visible:border-ring/60 focus-visible:ring-[3px] focus-visible:ring-ring/35'
					autoFocus
				/>

				<EditorFooter
					className='px-1'
					onSave={handleSave}
					saveShortcut='Enter'
					saveBlockedReason={validationError}
					status={validationError ? <span role='alert' title={validationError} className='text-destructive'>{validationError}</span> : null}
					clear={editorClear(nullable, () => onFinishedEditing(null))}
				/>
			</div>
		</EditorFocusTrap>
	);
};
