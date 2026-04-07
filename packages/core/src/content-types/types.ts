export const fieldTypes = [
  "text",
  "rich_text",
  "slug",
  "boolean",
  "number",
  "json",
  "date_time"
] as const;

export type FieldType = (typeof fieldTypes)[number];

export type ContentFieldDefinition = {
  name: string;
  slug: string;
  type: FieldType;
  required?: boolean;
  localized?: boolean;
  aiEnabled?: boolean;
};

export type ContentTypeDefinition = {
  workspaceId: string;
  name: string;
  slug: string;
  description?: string;
  supportsDraftPublish?: boolean;
  isSystem?: boolean;
  fields?: ContentFieldDefinition[];
};
