import { describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/api/documents/[kind]/[id]/route";

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  serverDb: async () => ({
    from: (table: string) => ({
      select: () => ({ eq: () => ({ single: () => lookup(table) }) }),
    }),
  }),
}));
vi.mock("@/lib/report-time", () => import("../src/lib/report-time"));
vi.mock("@/lib/utils", () => import("../src/lib/utils"));
vi.mock("@/lib/report-pdf", () => import("../src/lib/report-pdf"));

const id = "00000000-0000-4000-8000-000000000001";
function preview() {
  return GET(
    new Request(`http://localhost/api/documents/claim/${id}?format=preview`),
    { params: Promise.resolve({ kind: "claim", id }) },
  );
}

describe("private delivery claim preview", () => {
  it("keeps the source, approval and generation dates distinct", async () => {
    lookup.mockImplementation((table: string) =>
      table === "stations"
        ? { data: { name: "Sample station" } }
        : {
            data: {
              status: "approved",
              created_at: null,
              approved_at: "2026-12-31T19:00:00.000Z",
              reference: "SAMPLE-123",
              invoice: 1000,
              measured: 998,
              allowance: 1,
              shortage: 1,
              claim: 222,
              price: 222,
              loading_temp: 20,
              beta: 0.001,
              measurement: { arrival_temp: 19 },
            },
          },
    );
    const result = await preview();
    expect(result.headers.get("Cache-Control")).toBe("private, no-store");
    const data = await result.json();
    expect(data.issued).toBe("Unavailable");
    expect(data.sample).toBe(true);
    expect(data.rows).toContainEqual({
      label: "Owner approval (PKT)",
      value: expect.stringContaining("2027"),
    });
    expect(Number.isFinite(Date.parse(data.generatedAt))).toBe(true);
    expect(data.total.value).toBe("PKR 222");
  });
  it("still requires approval and a readable source", async () => {
    lookup
      .mockResolvedValueOnce({ data: { status: "dispatched" } })
      .mockResolvedValueOnce({ data: null });
    expect((await preview()).status).toBe(409);
    expect((await preview()).status).toBe(404);
  });
});
