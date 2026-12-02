import { ALL_CARDS } from "../../data/catalog";
import { activeFilterCount, EMPTY_FILTER, filterCards, toggle } from "./filter";

const run = (patch: Partial<typeof EMPTY_FILTER>) =>
  filterCards(ALL_CARDS, { ...EMPTY_FILTER, ...patch });

describe("collection filters", () => {
  it("no filter returns everything in catalog order", () => {
    expect(run({})).toEqual(ALL_CARDS);
  });

  it("search matches names, Spanish names, traits and ability text, accent-insensitive", () => {
    expect(run({ query: "odin" }).map((d) => d.id)).toContain("NC001");
    expect(
      run({ query: "thunder" }).every(
        (d) =>
          d.traits.includes("THUNDER") || /thunder/i.test(JSON.stringify(d)),
      ),
    ).toBe(true);
    expect(run({ query: "mjolnir thor" }).map((d) => d.id)).toEqual(
      expect.arrayContaining(["NC002"]),
    );
    expect(run({ query: "zzzz-no-card" })).toEqual([]);
  });

  it("combines groups with AND and values inside a group with OR", () => {
    const r = run({ mythologies: ["norse", "japanese"], types: ["summon"] });
    expect(r.length).toBeGreaterThan(5);
    expect(
      r.every(
        (d) =>
          ["norse", "japanese"].includes(d.mythology) &&
          d.kind === "equipment" &&
          d.summon,
      ),
    ).toBe(true);
  });

  it("filters by cost bucket, era, ability timing, unique and needs-check", () => {
    expect(run({ costs: [6] }).every((d) => "cost" in d && d.cost >= 6)).toBe(
      true,
    );
    expect(run({ eras: [2] }).every((d) => d.era === 2)).toBe(true);
    expect(
      run({ abilities: ["reveal"] }).every((d) =>
        d.abilities!.some((a) => a.timing === "reveal"),
      ),
    ).toBe(true);
    expect(
      run({ abilities: ["none"] }).every(
        (d) => (d.abilities ?? []).length === 0,
      ),
    ).toBe(true);
    expect(run({ uniqueOnly: true }).every((d) => d.unique)).toBe(true);
    expect(run({ needsCheck: true }).every((d) => d.info?.verify)).toBe(true);
  });

  it("sorts by cost, attack and name", () => {
    const byCost = run({ types: ["character"], sort: "cost" }).map((d) =>
      d.kind === "character" ? d.cost : -1,
    );
    expect(byCost).toEqual([...byCost].sort((a, b) => a - b));
    const byAttack = run({ types: ["character"], sort: "attack" }).map((d) =>
      d.kind === "character" ? d.attack : -1,
    );
    expect(byAttack).toEqual([...byAttack].sort((a, b) => b - a));
    const names = run({ sort: "name" }).map((d) => d.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it("counts active filters and toggles chips", () => {
    expect(
      activeFilterCount({
        ...EMPTY_FILTER,
        mythologies: ["norse"],
        uniqueOnly: true,
      }),
    ).toBe(2);
    expect(toggle(["a"], "b")).toEqual(["a", "b"]);
    expect(toggle(["a", "b"], "a")).toEqual(["b"]);
  });
});

test("cards without the sorted stat go last", () => {
  const r = filterCards(ALL_CARDS, { ...EMPTY_FILTER, sort: "attack" });
  const firstWithout = r.findIndex(
    (d) => d.kind !== "character" && d.kind !== "equipment",
  );
  expect(
    r
      .slice(firstWithout)
      .every((d) => d.kind !== "character" && d.kind !== "equipment"),
  ).toBe(true);
});
