import { z } from "zod";
import { CATALYST_TAGS } from "../types/catalyst.js";

/**
 * Strict JSON schema enforced on Layer C LLM structured outputs
 * to prevent hallucinated tags or ungrounded explanations.
 */
export const LlmAttributionOutputSchema = z.object({
  primaryCatalystTag: z.enum(CATALYST_TAGS),
  secondaryTags: z.array(z.enum(CATALYST_TAGS)).max(2).default([]),
  confidenceScore: z.number().int().min(0).max(100),
  llmAlignmentFlag: z
    .enum(["STRONG", "PARTIAL", "WEAK"])
    .default("STRONG")
    .describe("How strongly the candidate catalyst explains the move direction and magnitude."),
  explanation: z
    .string()
    .min(12)
    .max(320)
    .describe("Single grounded sentence explaining why the asset moved."),
  supportingEventIds: z
    .array(z.string())
    .describe("IDs of Layer B RawCatalystEvent items that justify this attribution."),
});

export type LlmAttributionOutput = z.infer<typeof LlmAttributionOutputSchema>;
