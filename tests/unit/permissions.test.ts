import { describe, expect, it } from "vitest";
import {
  atLeast,
  can,
  canRunSessions,
  effectivePermission,
  grantableLevels,
  rank,
} from "@/lib/permissions";

describe("permission levels", () => {
  it("are ordered viewer < member < trainer < exco < exco_admin < super_admin", () => {
    expect(rank("viewer")).toBeLessThan(rank("member"));
    expect(rank("member")).toBeLessThan(rank("trainer"));
    expect(rank("trainer")).toBeLessThan(rank("exco"));
    expect(rank("exco")).toBeLessThan(rank("exco_admin"));
    expect(rank("exco_admin")).toBeLessThan(rank("super_admin"));
  });

  it("atLeast compares levels and treats no level as nothing", () => {
    expect(atLeast("exco_admin", "exco")).toBe(true);
    expect(atLeast("exco", "exco")).toBe(true);
    expect(atLeast("trainer", "exco")).toBe(false);
    expect(atLeast(null, "viewer")).toBe(false);
    expect(atLeast(undefined, "viewer")).toBe(false);
  });
});

describe("effectivePermission (mirrors public.current_permission)", () => {
  it("takes the highest of base level and current-term titles", () => {
    expect(effectivePermission("member", ["exco", "trainer"], "active")).toBe("exco");
    expect(effectivePermission("super_admin", ["exco"], "active")).toBe("super_admin");
    expect(effectivePermission("member", [], "active")).toBe("member");
  });

  it("a lower title never lowers the base level (advisors need base = viewer)", () => {
    expect(effectivePermission("member", ["viewer"], "active")).toBe("member");
    expect(effectivePermission("viewer", ["viewer"], "active")).toBe("viewer");
  });

  it("gives no permission unless active", () => {
    expect(effectivePermission("super_admin", ["exco_admin"], "pending")).toBeNull();
    expect(effectivePermission("member", [], "suspended")).toBeNull();
    expect(effectivePermission("member", [], "alumni")).toBeNull();
  });
});

describe("grantableLevels", () => {
  it("never offers a level above your own", () => {
    expect(grantableLevels("exco_admin")).toEqual([
      "viewer",
      "member",
      "trainer",
      "exco",
      "exco_admin",
    ]);
    expect(grantableLevels("super_admin")).toContain("super_admin");
    expect(grantableLevels(null)).toEqual([]);
  });
});

describe("can", () => {
  it("matches the permission matrix for Phase 1 screens", () => {
    expect(can.manageMembers("exco")).toBe(false);
    expect(can.manageMembers("exco_admin")).toBe(true);
    expect(can.setSilatLevel("trainer")).toBe(true);
    expect(can.setSilatLevel("member")).toBe(false);
    expect(can.editSettings("exco_admin")).toBe(false);
    expect(can.editSettings("super_admin")).toBe(true);
    expect(can.viewApp("viewer")).toBe(true);
    expect(can.viewApp(null)).toBe(false);
  });
});

describe("canRunSessions (strict spec, mirrors public.can_run_sessions)", () => {
  it("allows trainer, exco_admin and super_admin only", () => {
    expect(canRunSessions("trainer")).toBe(true);
    expect(canRunSessions("exco_admin")).toBe(true);
    expect(canRunSessions("super_admin")).toBe(true);
    expect(canRunSessions("exco")).toBe(false);
    expect(canRunSessions("member")).toBe(false);
    expect(canRunSessions("viewer")).toBe(false);
    expect(canRunSessions(null)).toBe(false);
  });

  it("shows the Admin section to session runners and exco (posts)", () => {
    expect(can.seeAdmin("trainer")).toBe(true);
    expect(can.seeAdmin("exco")).toBe(true);
    expect(can.seeAdmin("member")).toBe(false);
    expect(can.seeAdmin("exco_admin")).toBe(true);
  });
});
