import { MEMBERSHIP_TYPES } from '@constructive-io/data';

export { MEMBERSHIP_TYPES };

export type MembershipType = (typeof MEMBERSHIP_TYPES)[keyof typeof MEMBERSHIP_TYPES];
