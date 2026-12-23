export { SchemaBuilderSidebar } from '../schema/schema-builder-tables/components/schemas/schema-builder-sidebar';
export { CreateTableCard } from '../schema/schema-builder-policies/components/tables/create-table-card';
export type { CreateTableCardProps } from '../schema/schema-builder-policies/components/tables/create-table-card';
export {
  DeleteTableDialog,
  RenameTableCard
} from '../schema/schema-builder-tables/components/tables';
export type { RenameTableCardProps } from '../schema/schema-builder-tables/components/tables/rename-table-card';
export { useDeleteTable } from '../schema/schema-builder-tables/lib/gql/hooks/schema-builder/use-delete-table';
export { useUpdateTable } from '../schema/schema-builder-tables/lib/gql/hooks/schema-builder/use-update-table';
export type { SchemaBuilderTablesCapabilities } from '../types';
