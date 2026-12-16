import { expect, test } from "@playwright/test";

test("serves the supplied Terminal 2 Floor 2 reference and an explicit blank variant", async ({ request }) => {
  const response = await request.get("/api/mock/floor-plans/terminal-2/floor-2");
  expect(response.status()).toBe(200);
  const plan = await response.json();
  expect(plan.meta).toMatchObject({ building: "Terminal 2", floor: "Floor 2" });
  expect(plan.canvas).toEqual({ width: 3157, height: 1322 });
  expect(plan.background.dataUrl).toBe("/plans/terminal-2-floor-2.png");
  expect(plan.blocks).toHaveLength(19);
  const blank=await (await request.get("/api/mock/floor-plans/terminal-2/floor-2?sample=blank")).json();
  expect(blank.background).toBeNull();expect(blank.blocks).toEqual([]);
  expect(plan.facilities).toEqual([]);
  expect(plan.settings.grid).toBe(true);
});

test("scopes storefront insights to the requested floor", async ({ request }) => {
  const floorOneResponse = await request.get("/api/mock/floor-plan/spaces?buildingId=terminal-2&floorId=floor-1");
  const floorTwoResponse = await request.get("/api/mock/floor-plan/spaces?buildingId=terminal-2&floorId=floor-2");
  expect(floorOneResponse.status()).toBe(200);
  expect(floorTwoResponse.status()).toBe(200);
  const floorOne = await floorOneResponse.json();
  const floorTwo = await floorTwoResponse.json();
  expect(floorOne.floorId).toBe("floor-1");
  expect(floorOne.spaces.length).toBeGreaterThan(0);
  expect(floorTwo.floorId).toBe("floor-2");
  expect(floorTwo.spaces).toHaveLength(19);
  expect(floorTwo.photos).toEqual(floorOne.photos);
});

test("returns 404 for floor locations without demo data", async ({ request }) => {
  const plan = await request.get("/api/mock/floor-plans/terminal-1/floor-2");
  const insights = await request.get("/api/mock/floor-plan/spaces?buildingId=terminal-1&floorId=floor-2");
  expect(plan.status()).toBe(404);
  expect((await plan.json()).error.code).toBe("FLOOR_PLAN_NOT_FOUND");
  expect(insights.status()).toBe(404);
  expect((await insights.json()).error.code).toBe("FLOOR_NOT_FOUND");
});
