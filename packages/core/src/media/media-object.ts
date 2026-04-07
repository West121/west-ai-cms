import { z } from "zod";

export const mediaObjectInputSchema = z.object({
  workspaceId: z.string().min(1),
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().int().nonnegative(),
  title: z.string().optional(),
  altText: z.string().optional()
});

export type MediaObjectInput = z.infer<typeof mediaObjectInputSchema>;

export function createMediaObjectInput(input: unknown): MediaObjectInput {
  return mediaObjectInputSchema.parse(input);
}
