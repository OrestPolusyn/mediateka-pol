import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";
import { DESCRIPTION_FILE, loadDescription } from "./description.ts";

type LoginDescription = {
  paths: {
    "/auth/login": {
      post: {
        requestBody: { content: { "application/json": { example: object } } };
      };
    };
  };
};

beforeEach(async () => {
  await prisma.user.deleteMany();
});

describe("GET /docs", () => {
  it("shows the page without a session", async () => {
    const res = await request(app).get("/docs").redirects(1);

    expect(res.status).toBe(200);
    expect(res.text).toContain('id="swagger-ui"');
  });

  it("does not serve the description as a file", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(404);
  });

  // The page that swagger-ui-dist ships with loads the Petstore API.
  it.each([
    "/docs/index.html",
    "/docs/index%2ehtml",
    "/docs/swagger-initializer.js",
  ])("does not serve %s from swagger-ui-dist", async (url) => {
    const res = await request(app).get(url);

    expect(res.status).toBe(404);
  });

  it("serves every file that the page links to", async () => {
    const page = await request(app).get("/docs/");
    const files = [...page.text.matchAll(/(?:href|src)="\.\/([^"]+)"/g)].map(
      ([, file]) => file,
    );

    expect(files).toContain("swagger-ui-init.js");
    for (const file of files) {
      const res = await request(app).get(`/docs/${file}`);
      expect(res.status, file).toBe(200);
    }
  });

  it("has a login example that logs in the demo user", async () => {
    const { paths } = loadDescription(DESCRIPTION_FILE) as LoginDescription;
    const { example } =
      paths["/auth/login"].post.requestBody.content["application/json"];
    // The same email and password as in prisma/seed.ts.
    await request(app)
      .post("/auth/register")
      .send({ email: "demo@example.com", password: "password123" });

    const res = await request(app).post("/auth/login").send(example);

    expect(res.status).toBe(200);
  });
});
