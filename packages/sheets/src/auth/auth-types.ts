// ============================================================================
// Auth Result Types
// ============================================================================

export interface AuthResultRecord {
	id: string;
	userId: string;
	accessToken: string;
	accessTokenExpiresAt: string;
	isVerified?: boolean | null;
	totpEnabled?: boolean | null;
}

// ============================================================================
// SignIn Mutation
// ============================================================================

export interface SignInInput {
	email: string;
	password: string;
	rememberMe?: boolean;
}

// ============================================================================
// SignUp Mutation
// ============================================================================

export interface SignUpInput {
	email: string;
	password: string;
}

// ============================================================================
// Forgot Password Mutation
// ============================================================================

export interface ForgotPasswordInput {
	email: string;
}

// ============================================================================
// Reset Password Mutation
// ============================================================================

export interface ResetPasswordInput {
	newPassword: string;
	resetToken: string;
	roleId?: string;
}

export interface SheetsAuthClient {
	signIn(input: SignInInput): Promise<AuthResultRecord | null | undefined>;
	signUp(input: SignUpInput): Promise<void>;
	forgotPassword(input: ForgotPasswordInput): Promise<void>;
	resetPassword(input: ResetPasswordInput): Promise<boolean | null | undefined>;
}

// ============================================================================
// Token Helper
// ============================================================================

export function toAuthToken(record: AuthResultRecord | null | undefined): { accessToken: string; expiresAt: string } | null {
	if (!record?.accessToken || !record?.accessTokenExpiresAt) {
		return null;
	}
	return {
		accessToken: record.accessToken,
		expiresAt: record.accessTokenExpiresAt,
	};
}
