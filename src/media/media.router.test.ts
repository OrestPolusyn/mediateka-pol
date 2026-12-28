import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  async function listTitles(query: string): Promise<string[]> {
    const res = await agent.get(`/media?${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map(({ title }) => title);
  }

  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });

  describe("sorted by rating", () => {
    const items = [
      { title: "Old five", type: "book", status: "completed", rating: 5 },
      { title: "Unrated completed", type: "book", status: "completed" },
      { title: "New five", type: "book", status: "completed", rating: 5 },
      { title: "Old planned", type: "book", status: "planned" },
      { title: "One", type: "book", status: "completed", rating: 1 },
      { title: "New planned", type: "book", status: "planned" },
      { title: "Three", type: "book", status: "completed", rating: 3 },
    ];

    beforeEach(async () => {
      for (const item of items) {
        await agent.post("/media").send(item);
      }
    });

    it("lists ratings from 5 to 1, then unrated items, newest first among equals", async () => {
      expect(await listTitles("sort=rating")).toEqual([
        "New five",
        "Old five",
        "Three",
        "One",
        "New planned",
        "Old planned",
        "Unrated completed",
      ]);
    });

    it("sorts the whole list, not each page", async () => {
      const res = await agent.get("/media?sort=rating&perPage=3&page=2");

      expect(res.body).toMatchObject({
        items: [
          { title: "One" },
          { title: "New planned" },
          { title: "Old planned" },
        ],
        totalItems: items.length,
        totalPages: 3,
      });
    });

    it("works together with the status filter", async () => {
      expect(await listTitles("sort=rating&status=completed")).toEqual([
        "New five",
        "Old five",
        "Three",
        "One",
        "Unrated completed",
      ]);
      expect(await listTitles("sort=rating&status=planned")).toEqual([
        "New planned",
        "Old planned",
      ]);
    });
  });

  it.each([
    "sort=rating_asc",
    "sort=title",
    "sort=ratign",
    "sort=",
    "sort=rating&sort=rating",
  ])("rejects %s", async (query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.sort");
  });

  describe("filtered by type", () => {
    const items = [
      { title: "Old book", type: "book", status: "completed", rating: 2 },
      { title: "Movie", type: "movie", status: "completed", rating: 5 },
      { title: "Best book", type: "book", status: "completed", rating: 5 },
      { title: "Series", type: "series", status: "planned" },
      { title: "Planned book", type: "book", status: "planned" },
      { title: "Game", type: "game", status: "in_progress" },
    ];

    beforeEach(async () => {
      for (const item of items) {
        await agent.post("/media").send(item);
      }
    });

    it.each([
      { type: "book", titles: ["Planned book", "Best book", "Old book"] },
      { type: "movie", titles: ["Movie"] },
      { type: "series", titles: ["Series"] },
      { type: "game", titles: ["Game"] },
    ])("lists only items of type $type, newest first", async (example) => {
      expect(await listTitles(`type=${example.type}`)).toEqual(example.titles);
    });

    it("lists only items that match both the type and the status", async () => {
      expect(await listTitles("type=book&status=completed")).toEqual([
        "Best book",
        "Old book",
      ]);
    });

    it("works together with sorting by rating", async () => {
      expect(await listTitles("type=book&sort=rating")).toEqual([
        "Best book",
        "Old book",
        "Planned book",
      ]);
    });

    it("counts only the matching items in the totals", async () => {
      const res = await agent.get("/media?type=book&perPage=2");

      expect(res.body).toMatchObject({
        items: [{ title: "Planned book" }, { title: "Best book" }],
        totalItems: 3,
        totalPages: 2,
      });
    });

    it("returns no items but the same totals after the last page", async () => {
      const res = await agent.get("/media?type=book&perPage=2&page=3");

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        items: [],
        totalItems: 3,
        totalPages: 2,
      });
    });

    it("returns an empty list when no item matches", async () => {
      const res = await agent.get("/media?type=game&status=completed");

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        items: [],
        totalItems: 0,
        totalPages: 0,
      });
    });

    it("ignores a misspelled parameter name", async () => {
      expect(await listTitles("types=book")).toHaveLength(items.length);
    });
  });

  it.each([
    "type=podcast",
    "type=boook",
    "type=Book",
    "type=",
    "type=book&type=movie",
    "type=book&type=book",
  ])("rejects %s", async (query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.type");
  });

  it("names every invalid parameter", async () => {
    const res = await agent.get("/media?type=podcast&page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.type");
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("does not match another user's items when filtering by type", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=game");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0, totalPages: 0 });
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
