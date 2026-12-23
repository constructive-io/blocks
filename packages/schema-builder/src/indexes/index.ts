export { IndexesView } from '../schema/schema-builder-indexes/components/table-editor/indexes';
export { IndexCard } from '../schema/schema-builder-indexes/components/table-editor/index-card';
export type { IndexCardProps } from '../schema/schema-builder-indexes/components/table-editor/index-card';
export {
  useCreateIndex,
  useDeleteIndex,
  useUpdateIndex
} from '../schema/schema-builder-indexes/lib/gql/hooks/schema-builder/use-index-mutations';
export type {
  CreateIndexInput,
  DeleteIndexInput,
  UpdateIndexInput
} from '../schema/schema-builder-indexes/lib/gql/hooks/schema-builder/use-index-mutations';
export type { SchemaBuilderIndexesCapabilities } from '../types';
