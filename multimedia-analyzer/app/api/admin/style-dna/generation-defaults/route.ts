import { createStyleDnaGenerationDefaultHttp } from "@/lib/reference-analysis/style-dna-generation-default-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createStyleDnaGenerationDefaultHttp();
export const GET = handlers.get;
export const PUT = handlers.put;
