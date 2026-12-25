import {
  executeConstructiveGraphQL,
  type ConstructiveGraphQLRuntime
} from './constructive-graphql';

const CREATE_PROFILE_GRANT_MUTATION = /* GraphQL */ `
  mutation ConsoleKitCreateOrgProfileGrant($input: CreateOrgProfileGrantInput!) {
    createOrgProfileGrant(input: $input) { orgProfileGrant { id } }
  }
`;

const CREATE_PROFILE_DEFINITION_GRANT_MUTATION = /* GraphQL */ `
  mutation ConsoleKitCreateOrgProfileDefinitionGrant(
    $input: CreateOrgProfileDefinitionGrantInput!
  ) {
    createOrgProfileDefinitionGrant(input: $input) {
      orgProfileDefinitionGrant { id }
    }
  }
`;

const CREATE_PROFILE_MUTATION = /* GraphQL */ `
  mutation ConsoleKitCreateOrgProfile($input: CreateOrgProfileInput!) {
    createOrgProfile(input: $input) { orgProfile { id } }
  }
`;

const UPDATE_PROFILE_MUTATION = /* GraphQL */ `
  mutation ConsoleKitUpdateOrgProfile($input: UpdateOrgProfileInput!) {
    updateOrgProfile(input: $input) { orgProfile { id } }
  }
`;

const DELETE_PROFILE_MUTATION = /* GraphQL */ `
  mutation ConsoleKitDeleteOrgProfile($input: DeleteOrgProfileInput!) {
    deleteOrgProfile(input: $input) { orgProfile { id } }
  }
`;

export function createOrganizationProfilesClient(runtime: ConstructiveGraphQLRuntime) {
  const mutate = (document: string, input: Record<string, unknown>) =>
    executeConstructiveGraphQL(runtime, 'admin', document, { input });

  return {
    createGrant: (orgProfileGrant: Readonly<{
      membershipId: string;
      profileId: string;
      entityId: string;
      isGrant: boolean;
    }>) => mutate(CREATE_PROFILE_GRANT_MUTATION, { orgProfileGrant }),
    createDefinitionGrant: (orgProfileDefinitionGrant: Readonly<{
      profileId: string;
      capabilityId: string;
      isGrant: boolean;
    }>) => mutate(CREATE_PROFILE_DEFINITION_GRANT_MUTATION, { orgProfileDefinitionGrant }),
    create: (orgProfile: Readonly<{ entityId: string; name: string; description?: string }>) =>
      mutate(CREATE_PROFILE_MUTATION, { orgProfile }),
    update: (id: string, orgProfilePatch: Readonly<{ name: string; description?: string }>) =>
      mutate(UPDATE_PROFILE_MUTATION, { id, orgProfilePatch }),
    delete: (id: string) => mutate(DELETE_PROFILE_MUTATION, { id })
  };
}
