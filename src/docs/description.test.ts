import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Validator } from "@seriousme/openapi-schema-validator";
import type { IRouter } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { app } from "../app.ts";
import type { Schemas } from "../middleware/validate.ts";
import { DESCRIPTION_FILE, loadDescription } from "./description.ts";
import { docsRouter } from "./docs.router.ts";

const METHODS = ["get", "post", "put", "patch", "delete"] as const;
type Method = (typeof METHODS)[number];

type JsonSchema = Record<string, unknown>;

type Parameter = {
  name: string;
  in: string;
  required?: boolean;
  schema: JsonSchema;
};

type Operation = {
  parameters?: Parameter[];
  requestBody?: {
    required?: boolean;
    content: { "application/json": { schema: JsonSchema } };
  };
  security?: unknown[];
};

type Paths = Record<
  string,
  Partial<Record<Method, Operation>> & { parameters?: Parameter[] }
>;

// Missing from the Express types.
type ListedRoute = { path: string | RegExp; router: IRouter | undefined };
type ListingRouter = IRouter & { listRoutes(): ListedRoute[] };

const description = loadDescription(DESCRIPTION_FILE);

// Maps an endpoint, such as "GET /media/{id}", to the schemas that its
// validate() middleware uses.
function endpointsInCode(router: IRouter, prefix = ""): Map<string, Schemas> {
  const endpoints = new Map<string, Schemas>();
  for (const { route } of router.stack) {
    if (route === undefined) {
      continue;
    }
    const url = `${prefix}${route.path}`
      .replace(/(.)\/$/, "$1")
      .replace(/:(\w+)/g, "{$1}");
    for (const { method, handle } of route.stack) {
      const endpoint = `${method.toUpperCase()} ${url}`;
      const schemas = "schemas" in handle ? (handle.schemas as Schemas) : {};
      endpoints.set(endpoint, { ...endpoints.get(endpoint), ...schemas });
    }
  }
  for (const mounted of (router as ListingRouter).listRoutes()) {
    if (mounted.router !== undefined && mounted.router !== docsRouter) {
      const nested = endpointsInCode(
        mounted.router,
        `${prefix}${String(mounted.path)}`,
      );
      for (const [endpoint, schemas] of nested) {
        endpoints.set(endpoint, schemas);
      }
    }
  }
  return endpoints;
}

function endpointsInDescription(): Map<string, Operation> {
  const { paths } = new Validator().resolveRefs({
    specification: structuredClone(description),
  }) as { paths: Paths };
  const endpoints = new Map<string, Operation>();
  for (const [url, item] of Object.entries(paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation !== undefined) {
        endpoints.set(`${method.toUpperCase()} ${url}`, {
          ...operation,
          parameters: [
            ...(item.parameters ?? []),
            ...(operation.parameters ?? []),
          ],
        });
      }
    }
  }
  return endpoints;
}

// Keeps only what limits the value, in a fixed order.
function constraints(schema: JsonSchema): JsonSchema {
  const result = { ...schema };
  delete result["description"];
  delete result["example"];
  // Compared in a separate test, see "accepts an empty body".
  delete result["minProperties"];
  // The default email pattern of Zod: "format: email" says enough.
  if (result["pattern"] === z.regexes.email.source) {
    delete result["pattern"];
  }
  for (const key of ["enum", "required"]) {
    const values = result[key];
    if (Array.isArray(values)) {
      result[key] = values.map(String).sort();
    }
  }
  if (result["properties"] !== undefined) {
    result["properties"] = Object.fromEntries(
      Object.entries(result["properties"] as Record<string, JsonSchema>).map(
        ([name, property]) => [name, constraints(property)],
      ),
    );
  }
  return result;
}

function codeConstraints(schema: z.ZodType | undefined) {
  return schema === undefined
    ? undefined
    : constraints(
        z.toJSONSchema(schema, { target: "openapi-3.0", io: "input" }),
      );
}

function parameterConstraints(operation: Operation, location: string) {
  const parameters = (operation.parameters ?? []).filter(
    (parameter) => parameter.in === location,
  );
  if (parameters.length === 0) {
    return undefined;
  }
  const required = parameters.filter((parameter) => parameter.required);
  return constraints({
    type: "object",
    properties: Object.fromEntries(
      parameters.map(({ name, schema }) => [name, schema]),
    ),
    ...(required.length > 0 && { required: required.map(({ name }) => name) }),
  });
}

const inCode = endpointsInCode(app.router);
const inDescription = endpointsInDescription();
const shared = [...inCode.keys()].filter((key) => inDescription.has(key));

describe("docs/openapi.yaml", () => {
  it("is valid OpenAPI", async () => {
    const result = await new Validator().validate(structuredClone(description));

    expect(result).toEqual({ valid: true });
  });

  it("lists the same endpoints as the code", () => {
    expect([...inDescription.keys()].sort()).toEqual([...inCode.keys()].sort());
  });
});

describe.each(shared)("%s in docs/openapi.yaml", (endpoint) => {
  const schemas = inCode.get(endpoint) ?? {};
  const operation = inDescription.get(endpoint) ?? {};
  const body = operation.requestBody;
  const bodySchema = body?.content["application/json"].schema;

  it("has the same body, query and path parameters as the code", () => {
    expect({
      body: bodySchema && constraints(bodySchema),
      query: parameterConstraints(operation, "query"),
      params: parameterConstraints(operation, "path"),
    }).toEqual({
      body: codeConstraints(schemas.body),
      query: codeConstraints(schemas.query),
      params: codeConstraints(schemas.params),
    });
  });

  // z.toJSONSchema() does not export refine(), so "at least one field" does
  // not show up in the comparison above.
  it.runIf(schemas.body)("accepts an empty body only if the code does", () => {
    const required = bodySchema?.["required"] ?? [];
    const emptyIsDescribed =
      (required as string[]).length === 0 &&
      Number(bodySchema?.["minProperties"] ?? 0) === 0;

    expect(emptyIsDescribed).toBe(schemas.body?.safeParse({}).success);
    expect(!body?.required).toBe(schemas.body?.safeParse(undefined).success);
  });

  it("needs a session only if the code does", async () => {
    const [method, url] = endpoint.split(" ") as [string, string];

    const res = await request(app)[method.toLowerCase() as Method](
      url.replace("{id}", "1"),
    );

    expect(res.status === 401).toBe((operation.security ?? []).length > 0);
  });
});

describe("loadDescription", () => {
  it("names the file when it is missing", () => {
    const file = path.join(tmpdir(), "missing-openapi.yaml");

    expect(() => loadDescription(file)).toThrow(file);
  });

  it("names the file when it has a syntax error", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "openapi-"));
    const file = path.join(folder, "openapi.yaml");
    writeFileSync(file, "openapi: [3.0.3");

    try {
      expect(() => loadDescription(file)).toThrow(file);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});
