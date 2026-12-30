// Meta query types
export type {
	MetaQuery,
	Metaschema,
	MetaSchema,
	MetaschemaTable,
	MetaschemaTableQuery,
	MetaschemaField,
	MetaschemaEnum,
	MetaschemaType,
	MetaType,
	MetaschemaScalarEncoding,
	ScalarEncodingKind,
	MetaschemaTableInflection,
	MetaschemaIndex,
	MetaschemaConstraints,
	MetaschemaForeignKeyConstraint,
	MetaschemaPrimaryKeyConstraint,
	MetaschemaUniqueConstraint,
	MetaschemaTableRelation,
	MetaschemaTableBelongsToRelation,
	MetaschemaTableHasRelation,
	MetaschemaTableManyToManyRelation,
	MetaschemaStorage,
	MetaschemaStorageUpload,
	MetaschemaFileField,
	MetaschemaSearchColumn,
	MetaschemaSearchConfig,
	MetaschemaSearch,
	MetaschemaI18nField,
	MetaschemaI18n,
	MetaschemaRealtime,
	MetaschemaScopeTier,
	MetaschemaScope,
	MetaContractIntrospectionQuery,
	MetaContractTypeAlias,
	MetaContractCompatibility,
	MetaContractStatus,
} from './meta-query.types';

export {
	META_CONTRACT_VERSION,
	META_CONTRACT_REQUIREMENTS,
	META_CONTRACT_INTROSPECTION_SOURCE,
	META_CONTRACT_INTROSPECTION_DOCUMENT,
	META_QUERY_SOURCE,
	META_DOCUMENT,
	MetaContractError,
	assessMetaContract,
	assertMetaContract,
	assertMetaQuery,
	parseMetaSearchWeights,
} from './meta-query';

// Table model: one normalized model per table from `_meta` and targeted introspection
export * from './table-model';
export * from './container-binding';

// Data types (Dashboard-specific adapter + meta types)
export {
	pgFieldToCamelCase,
	cleanTable,
} from './data.types';
export type {
	MetaTable,
	MetaField,
	MetaFieldType,
	MetaRelations,
	MetaBelongsToRelation,
	MetaHasOneRelation,
	MetaHasManyRelation,
	MetaManyToManyRelation,
	CleanTable,
	CleanField,
	CleanRelations,
	CleanBelongsToRelation,
	CleanHasOneRelation,
	CleanHasManyRelation,
	CleanManyToManyRelation,
	TableInflection,
	TableQueryNames,
} from './data.types';

export {
	DEFAULT_CONSOLE_APPLICATION_SCOPES,
	selectConsoleDataTables,
} from './console-data-tables';
export type { SelectConsoleDataTablesOptions } from './console-data-tables';

export { isSystemTable, tableRolesFromCatalog } from './system-tables';

export { resolveFilesTable, uploadBucket, uploadOwner } from './file-storage';
export type { FileStorageBinding, FilesTableMeta, FilesTableResolution, ResolveFilesTableInput, ScopedTableMeta } from './file-storage';
export {
	UPLOAD_PAYLOAD_FIELDS,
	MAX_HASHED_FILE_BYTES,
	CHECKSUM_SHA256_HEADER,
	UPLOAD_ID_HEADER,
	STORAGE_UPLOAD_BLOCKED_MESSAGE,
	unfinishedUploadOf,
	withUnfinishedUpload,
	readUploadPayload,
	sha256HexFromBuffer,
	sha256HexOfFile,
	sha256HexToBase64,
	fallbackPutHeaders,
	putResponseOf,
	abortError,
	isAbortError,
	isSignedStorageUrl,
	createStorageUploadSender,
	putStorageFile,
	transferStorageFile,
} from './storage-transport';
export type {
	StorageUploadProgress,
	StoragePutOptions,
	StoragePutResponse,
	StoragePutFn,
	StorageFileProjection,
	StorageUploadPayload,
	UnfinishedStorageUpload,
	StorageUploadRequestInput,
	StorageUploadRequester,
	StorageUploadRoute,
	StorageTransferOptions,
	StorageBucketVisibility,
	StorageBucketSummary,
	StorageObjectStatus,
	StorageObjectSummary,
	StorageObjectSortColumn,
	StorageObjectSort,
	ListStorageBucketsInput,
	ListStorageObjectsInput,
	UploadStorageObjectInput,
	StorageImageUrlOptions,
	StorageImageVariant,
	StorageImageVariantsOptions,
	StorageResolvedImage,
	StorageTransport,
} from './storage-transport';
export type { PlatformTableCategory, TableRole, TableRoles } from './system-tables';

export {
	assessTableWriteCapability,
	getRowIdentityDefinition,
	resolveRowIdentity,
	rowIdentityToPrimaryKey,
	serializeRowIdentity,
} from './row-identity';
export type {
	RowIdentity,
	RowIdentityDefinition,
	RowIdentityField,
	RowIdentityObject,
	RowIdentityResolution,
	RowIdentityValue,
	TableWriteCapability,
} from './row-identity';

export {
	analyzeSchemaIntrospectionCompatibility,
	assessSchemaIntrospectionCompatibility,
	normalizeSchemaEnumInputValues,
} from './schema-introspection-compatibility';
export type {
	SchemaEnumFieldMapping,
	SchemaEnumValueToken,
	SchemaIntrospectionAnalysis,
	SchemaIntrospectionCompatibility,
	SchemaIntrospectionCompatibilityStatus,
} from './schema-introspection-compatibility';

// Query/filter/pagination types
export type {
	PageInfo,
	ConnectionResult,
	QueryOptions,
	FilterOperator,
	FieldFilter,
	RelationalFilter,
	Filter,
	OrderByItem,
} from './data.types';
export type { MutationOptions } from './data.types';

// Typed document
export { TypedDocumentString } from '@constructive-io/graphql-query/client';

// Field selector
export {
	convertToSelectionOptions,
	isRelationalField,
	getAvailableRelations,
	validateFieldSelection,
} from '@constructive-io/graphql-query/generators';
export type {
	SimpleFieldSelection,
	FieldSelectionPreset,
	FieldSelection,
	SelectionOptions,
} from '@constructive-io/graphql-query/types/selection';

// NOTE: QueryFieldSelection and QuerySelectionOptions from types/core are
// different types than FieldSelection/SelectionOptions from types/selection.
// The query-builder types use the QB-prefixed aliases below.

// Query generators and naming helpers
export {
	toCamelCasePlural,
	toCamelCaseSingular,
	toPatchFieldName,
	toCreateMutationName,
	toUpdateMutationName,
	toDeleteMutationName,
	toCreateInputTypeName,
	toUpdateInputTypeName,
	toDeleteInputTypeName,
	toFilterTypeName,
	toOrderByEnumValue,
	toOrderByTypeName,
	normalizeInflectionValue,
	cleanTableToMetaObject,
	generateIntrospectionSchema,
	createASTQueryBuilder,
	buildSelect,
	buildFindOne,
	buildCount,
	buildPostGraphileCreate,
	buildPostGraphileUpdate,
	buildPostGraphileDelete,
} from '@constructive-io/graphql-query/generators';

// Error handling — canonical @constructive-io/errors + app-level ergonomics
export {
	ConstructiveError,
	classify,
	errors,
	format,
	isPublicCode,
	parse,
	toError,
	createError,
	parseError,
	parseGraphQLError,
	getErrorCode,
	AUTHENTICATION_ERROR_CODES,
	isAuthenticationCode,
	isAuthenticationError,
	isRetryable,
	withRetry,
	CONSTRAINT_MESSAGES,
	getConstraintMessage,
	getHumanReadableError,
} from './error-handler';
export type { ErrorClass, ErrorContext, ParsedError } from './error-handler';

// Mutation input
export {
	stripEmpty,
	asFieldIds,
	prepareMutationInput,
	prepareCreateInput,
	prepareUpdateInput,
	preparePatchInput,
} from './mutation-input';
export type {
	PartialBy,
	PrepareInputOptions,
} from './mutation-input';

// Query builder
export { QueryBuilder } from '@constructive-io/graphql-query/query-builder';
export type {
	ASTNode,
	NestedProperties,
	QueryProperty,
	QueryDefinition,
	MutationDefinition,
	MetaFieldType as QBMetaFieldType,
	MetaField as QBMetaField,
	MetaConstraint,
	MetaForeignConstraint,
	MetaTable as QBMetaTable,
	MetaObject,
	GraphQLVariableValue,
	GraphQLVariables,
	QueryFieldSelection,
	QuerySelectionOptions,
	QueryBuilderInstance,
	ASTFunctionParams,
	MutationASTParams,
	QueryBuilderOptions,
	QueryBuilderResult,
	IQueryBuilder,
	ObjectArrayItem,
	StrictRecord,
	QueryIntrospectionSchema as IntrospectionSchema,
} from '@constructive-io/graphql-query/types/core';
export { isGraphQLVariableValue, isGraphQLVariables } from '@constructive-io/graphql-query/types/core';

// Standard introspection complements `_meta` for filters, pagination, input
// objects, enum values, and custom root operations.
export { SCHEMA_INTROSPECTION_QUERY } from '@constructive-io/graphql-query/introspect/schema-query';
export type { IntrospectionQueryResponse } from '@constructive-io/graphql-query/introspect/schema-query';
export {
	buildTypeRegistry,
	transformSchemaToOperations,
	filterOperations,
	getTableOperationNames,
	isTableOperation,
	getCustomOperations,
} from '@constructive-io/graphql-query/introspect/transform-schema';
export type {
	TransformSchemaResult,
	TableOperationNames,
} from '@constructive-io/graphql-query/introspect/transform-schema';

// AST builders
export {
	getAll,
	getCount,
	getMany,
	getOne,
	createOne,
	patchOne,
	deleteOne,
	getSelections,
} from '@constructive-io/graphql-query/ast';

// Custom AST builders
export {
	getCustomAst,
	getCustomAstForCleanField,
	requiresSubfieldSelection,
	geometryPointAst,
	geometryCollectionAst,
	geometryAst,
	intervalAst,
	isIntervalType,
} from '@constructive-io/graphql-query/custom-ast';

// MetaObject utilities
export { convertFromMetaSchema } from '@constructive-io/graphql-query/meta-object/convert';
export { validateMetaObject } from '@constructive-io/graphql-query/meta-object/validate';
export type { ValidationResult } from '@constructive-io/graphql-query/meta-object/validate';

// Policy provisioning contract
export {
	MEMBERSHIP_TYPES,
	CRUD_OPERATIONS,
	CRUD_TO_PRIVILEGE,
	DEFAULT_CRUD_GRANT_PRIVILEGES,
	POLICY_PROVISIONING_CONFIG,
	DATA_NODE_GENERATED_FIELDS,
	getPolicyProvisioningConfig,
	getPolicyCategory,
	getDataNodeForPolicy,
	policyRequiresDataNode,
	policyCanBeNodeless,
	getGeneratedFields,
	hasGeneratedFields,
	getPolicyFieldDefaults,
	getFieldsRequiringColumns,
	sanitizePolicyData,
	injectSchemaFields,
	buildNodeData,
	buildNodeDataForDataNodeType,
	groupCrudOperationsByConfig,
} from './policy-provisioning';
export type {
	PolicyFieldType,
	PolicyFieldComponent,
	PolicyProvisioningCategory,
	PolicyFieldOverride,
	PolicyProvisioningConfig,
	GeneratedField,
	CrudOperation,
	CrudOperationPolicyConfig,
	GroupedCrudPrivileges,
} from './policy-provisioning';
