import { describe, expect, it } from "vitest";
import { buildOrgChart, type OrgTitle } from "@/lib/org-chart";

const titles: OrgTitle[] = [
  { id: "advisor", name: "Penasihat", parentId: null, order: 10 },
  { id: "pres", name: "Yang Dipertua", parentId: "advisor", order: 20 },
  { id: "vp", name: "Naib Yang Dipertua", parentId: "pres", order: 30 },
  { id: "sec", name: "Setiausaha", parentId: "vp", order: 40 },
  { id: "tre", name: "Bendahari", parentId: "vp", order: 50 },
  { id: "member", name: "Ahli", parentId: null, order: 90 },
];

describe("buildOrgChart", () => {
  it("nests titles under their parents in display order", () => {
    const holders = new Map([
      ["pres", ["Ali"]],
      ["sec", ["Siti"]],
      ["tre", ["Abu"]],
    ]);
    const tree = buildOrgChart(titles, holders);
    // Penasihat has no holder but has holders below, so it stays.
    expect(tree.map((n) => n.title.id)).toEqual(["advisor"]);
    const vp = tree[0].children[0].children[0];
    expect(vp.title.id).toBe("vp");
    expect(vp.children.map((n) => n.title.id)).toEqual(["sec", "tre"]);
    expect(vp.children[0].holders).toEqual(["Siti"]);
  });

  it("leaves out titles nobody holds", () => {
    const tree = buildOrgChart(titles, new Map([["member", ["Ahmad"]]]));
    expect(tree.map((n) => n.title.id)).toEqual(["member"]);
  });

  it("treats a missing parent as top level and survives loops", () => {
    const odd: OrgTitle[] = [
      { id: "a", name: "A", parentId: "gone", order: 1 },
      { id: "b", name: "B", parentId: "c", order: 1 },
      { id: "c", name: "C", parentId: "b", order: 1 },
    ];
    const tree = buildOrgChart(
      odd,
      new Map([
        ["a", [1]],
        ["b", [2]],
      ]),
    );
    expect(tree.map((n) => n.title.id)).toEqual(["a"]);
  });
});
