import { z } from "zod";

export const askInfoMeta = z.object({ question: z.string().min(1).max(300) });
export const answerInfoMeta = z.object({ answer: z.string().min(1).max(500) });
