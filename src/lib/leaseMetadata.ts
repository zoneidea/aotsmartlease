import { z } from "zod";

export const leaseDocumentSchema = z.object({
  id: z.string().min(1).max(100), fileName: z.string().min(1).max(255), mime: z.literal("application/pdf"),
  size: z.number().int().positive().max(20 * 1024 * 1024), pageCount: z.number().int().min(1).max(200),
  sha256: z.string().regex(/^[a-f0-9]{64}$/), uploadedAt: z.iso.datetime(),
  kind: z.enum(["lease", "renewal", "addendum"]), supersedesId: z.string().optional(),
});
export type LeaseDocument = z.infer<typeof leaseDocumentSchema>;
export const leaseMetadataFields = {
  historicalOnly: z.boolean().optional(), historicalAverageThb: z.number().nonnegative().optional(),
  contactPerson: z.string().max(200).optional(), contactEmail: z.union([z.email(), z.literal("")]).optional(),
  securityDeposit: z.object({ months: z.number().min(0).max(60), amountThb: z.number().nonnegative().max(999999999.99), status: z.enum(["Paid", "Pending"]) }).optional(),
  expiryAlertDays: z.array(z.number().int().min(1).max(365)).max(10).refine(a => new Set(a).size === a.length, "Alert days must be unique").optional(),
  documents: z.array(leaseDocumentSchema).max(50).optional(),
  renewedFromId: z.string().optional(), renewalRootId: z.string().optional(), renewalReason: z.string().max(1000).optional(),
  signingTenantName: z.string().optional(), signingShopName: z.string().optional(),
  createdAt: z.iso.datetime().optional(), updatedAt: z.iso.datetime().optional(),
};
export type LeaseMetadata = z.infer<z.ZodObject<typeof leaseMetadataFields>>;
