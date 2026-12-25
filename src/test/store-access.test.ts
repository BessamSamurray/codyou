import { describe, expect, it } from "vitest";
import {
  asActiveStore,
  emptyActiveStore,
  pickActiveStore,
  type MembershipRow,
  type StoreRow,
} from "@/lib/store-access";

function store(overrides: Partial<StoreRow> = {}): StoreRow {
  return {
    id: "s1",
    owner_id: "u1",
    name: "Atlas Store",
    wilaya: "16 - Alger",
    phone: null,
    onboarding_completed: true,
    onboarding_step: 5,
    ...overrides,
  };
}

describe("pickActiveStore", () => {
  const owned = store();

  it("uses the owned store for its owner", () => {
    const active = pickActiveStore({
      userId: "u1",
      ownedStore: owned,
      memberships: [],
      memberStores: [],
    });
    expect(active).toMatchObject({
      storeId: "s1",
      storeName: "Atlas Store",
      userRole: "owner",
      isOwner: true,
      onboardingCompleted: true,
      onboardingStep: 5,
    });
  });

  it("resolves a team member from user_roles without owning a store", () => {
    const active = pickActiveStore({
      userId: "u2",
      ownedStore: null,
      memberships: [{ store_id: "s1", role: "manager" }],
      memberStores: [owned],
    });
    expect(active).toMatchObject({
      storeId: "s1",
      storeName: "Atlas Store",
      userRole: "manager",
      isOwner: false,
      onboardingCompleted: true,
      onboardingStep: 0,
    });
  });

  it("prefers a team membership over an un-onboarded auto-created store", () => {
    const invited = store();
    const ownEmpty = store({
      id: "s2",
      owner_id: "u2",
      name: "pending-store",
      onboarding_completed: false,
      onboarding_step: 0,
    });
    const active = pickActiveStore({
      userId: "u2",
      ownedStore: ownEmpty,
      memberships: [{ store_id: "s1", role: "agent" }],
      memberStores: [invited],
    });
    expect(active).toMatchObject({
      storeId: "s1",
      userRole: "agent",
      isOwner: false,
      onboardingCompleted: true,
    });
  });

  it("keeps an onboarded owned store over a team membership", () => {
    const second = store({ id: "s2", owner_id: "u9" });
    const active = pickActiveStore({
      userId: "u1",
      ownedStore: owned,
      memberships: [
        { store_id: "s1", role: "owner" },
        { store_id: "s2", role: "agent" },
      ],
      memberStores: [owned, second],
    });
    expect(active).toMatchObject({ storeId: "s1", userRole: "owner", isOwner: true });
  });

  it("ignores the owner role row for the owned store", () => {
    const ownEmpty = store({ onboarding_completed: false, onboarding_step: 2 });
    const active = pickActiveStore({
      userId: "u1",
      ownedStore: ownEmpty,
      memberships: [{ store_id: "s1", role: "owner" }],
      memberStores: [ownEmpty],
    });
    expect(active).toMatchObject({
      storeId: "s1",
      userRole: "owner",
      onboardingCompleted: false,
      onboardingStep: 2,
    });
  });

  it("skips invalid roles and memberships whose store is missing", () => {
    const active = pickActiveStore({
      userId: "u2",
      ownedStore: null,
      memberships: [
        { store_id: "s1", role: "superadmin" },
        { store_id: "ghost", role: "agent" },
      ],
      memberStores: [owned],
    });
    expect(active).toEqual(emptyActiveStore());
  });

  it("picks the first valid joined membership", () => {
    const later = store({ id: "s2", owner_id: "u9", name: "Second" });
    const memberships: MembershipRow[] = [
      { store_id: "missing", role: "agent" },
      { store_id: "s2", role: "stock_keeper" },
      { store_id: "s1", role: "agent" },
    ];
    const active = pickActiveStore({
      userId: "u2",
      ownedStore: null,
      memberships,
      memberStores: [owned, later],
    });
    expect(active).toMatchObject({ storeId: "s2", userRole: "stock_keeper", storeName: "Second" });
  });
});

describe("asActiveStore", () => {
  it("passes through resolved stores and rejects undefined test doubles", () => {
    const value = emptyActiveStore();
    expect(asActiveStore(value)).toBe(value);
    expect(asActiveStore(undefined)).toBeNull();
    expect(asActiveStore(null)).toBeNull();
  });
});
