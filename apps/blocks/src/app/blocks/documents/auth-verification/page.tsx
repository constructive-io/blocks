import type { Metadata } from 'next';

import { AuthVerificationShowcase } from '@/components/documents-showcase/auth-verification-showcase';
import { withBase } from '@/lib/site';

export const metadata: Metadata = {
	title: 'Auth & verification blocks',
	description:
		'Interactive showcase of ContactVerification, AuthGate, StepUpGate, and BotChallenge nodes with the server gates each one requires.',
	alternates: { canonical: withBase('/blocks/documents/auth-verification') },
	robots: { follow: false, index: false },
};

export default function AuthVerificationShowcasePage() {
	return <AuthVerificationShowcase />;
}
