import { z } from "zod";

const aiJobKindSchema = z.enum([
  "generate-field",
  "generate-draft",
  "check-entry"
]);

const aiJobStatusSchema = z.enum([
  "queued",
  "running",
  "succeeded",
  "failed"
]);

export const aiJobSchema = z.object({
  id: z.string().min(1),
  kind: aiJobKindSchema,
  status: aiJobStatusSchema,
  workspaceId: z.string().min(1),
  input: z.record(z.string(), z.unknown()),
  output: z.record(z.string(), z.unknown()).optional(),
  error: z.string().optional()
});

export type AiJob = z.infer<typeof aiJobSchema>;
export type AiJobKind = z.infer<typeof aiJobKindSchema>;
export type AiJobStatus = z.infer<typeof aiJobStatusSchema>;
