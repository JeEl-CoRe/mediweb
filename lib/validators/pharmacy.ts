import { z } from "zod";

export const toggleOutOfStockSchema = z.object({
  isOutOfStock: z.boolean(),
});

export type ToggleOutOfStockInput = z.infer<typeof toggleOutOfStockSchema>;
