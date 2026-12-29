import { defaultRecap } from "./routing";

test("Le récap suit la période du profil sans tronquer les périodes libres", () => {
  expect(defaultRecap("2026")).toBe("annuel");
  expect(defaultRecap("2026-03")).toBe("mensuel");
  expect(defaultRecap("month")).toBe("mensuel");
  for (const range of ["all", "3m", "6m"]) expect(defaultRecap(range)).toBeUndefined();
});
