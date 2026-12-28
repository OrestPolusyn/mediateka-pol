import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { JsonObject } from "swagger-ui-express";
import { parse } from "yaml";

export const DESCRIPTION_FILE = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);

export function loadDescription(file: string): JsonObject {
  try {
    return parse(readFileSync(file, "utf8")) as JsonObject;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot load the API description ${file}: ${reason}`, {
      cause: error,
    });
  }
}
