import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveThemeTokens } from "@restaurant-platform/ui-tokens";

const harness = vi.hoisted(() => ({ pathname: "/dashboard", primary: "#A51D22", navigate: vi.fn() }));
vi.mock("react", async load => ({ ...await load<typeof import("react")>(),
  useEffect: () => undefined, useState: (initial: unknown) => [initial, vi.fn()] }));
vi.mock("react-native", () => ({ Image: "Image", KeyboardAvoidingView: "KeyboardAvoidingView", Pressable: "Pressable",
  ScrollView: "ScrollView", Text: "Text", View: "View", useWindowDimensions: () => ({ fontScale: 1 }),
  StyleSheet: { create: (value: unknown) => value } }));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: "SafeAreaView" }));
vi.mock("expo-router", () => ({ Redirect: "Redirect", Slot: "Slot", usePathname: () => harness.pathname,
  useRouter: () => ({ navigate: harness.navigate }) }));
vi.mock("../auth/AuthProvider", () => ({ useOperationsAuth: () => ({ state: { status: "ready", userId: "owner-a",
  membership: { restaurantId: "11111111-1111-4111-8111-111111111111", active: true, role: "OWNER" } } }) }));
vi.mock("../tenant", () => ({ readEmbeddedTenant: () => ({ restaurantId: "11111111-1111-4111-8111-111111111111", environment: "development" }) }));
vi.mock("../auth/WorkspaceBoundary", () => ({ WorkspaceBoundary: "WorkspaceBoundary" }));
vi.mock("../branding/RuntimeBrandingProvider", () => ({ RuntimeBrandingProvider: "RuntimeBrandingProvider",
  useRuntimeBranding: () => ({ displayName: "Synthetic Restaurant", logoUrl: null }) }));
vi.mock("../components/ui", () => ({ useUiTheme: () => resolveThemeTokens({ primaryColor: harness.primary }) }));
vi.mock("./OperationsLanguage", () => ({ OperationsLanguageProvider: "OperationsLanguageProvider",
  useOperationsLanguage: () => ({ language: "en", setLanguage: vi.fn() }), useOperationsText: () => (english: string) => english }));
vi.mock("./DraftNavigationProvider", () => ({ DraftNavigationProvider: "DraftNavigationProvider" }));
vi.mock("../hooks/useUnsavedChanges", () => ({ useDraftNavigation: () => ({ requestNavigation: (navigate: () => void) => navigate() }) }));
vi.mock("../features/management/InvitationRecoveryProvider", () => ({ InvitationRecoveryProvider: "InvitationRecoveryProvider" }));
vi.mock("./WorkspaceTools", () => ({ WorkspaceTools: "WorkspaceTools" }));

import WorkspaceLayout from "../../app/(workspace)/_layout";

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  return isValidElement<Record<string, unknown>>(node) ? [node, ...elements(node.props.children as ReactNode)] : [];
}

describe("installed Operations navigation artwork", () => {
  beforeEach(() => { harness.pathname = "/dashboard"; harness.primary = "#A51D22"; harness.navigate.mockReset(); });

  it.each(["#A51D22", "#234D3C"])("preserves opaque PNG pictograms and %s selection semantics", primary => {
    harness.primary = primary;
    const color = resolveThemeTokens({ primaryColor: primary }).color;
    const content = elements(WorkspaceLayout()).find(item => typeof item.type === "function")!;
    const tree = (content.type as () => ReactNode)();
    const tabs = elements(tree).filter(item => item.props.accessibilityRole === "tab");
    expect(tabs.map(tab => tab.props.accessibilityLabel)).toEqual(["Today", "Orders", "Delivery", "More"]);
    for (const tab of tabs) {
      const image = elements(tab).find(item => item.type === "Image")!;
      const iconStyle = Object.assign({}, ...[image.props.style].flat()) as Record<string, unknown>;
      expect(image.props.source).toBeTruthy();
      expect(image.props).toMatchObject({ accessible: false, resizeMode: "contain" });
      expect(iconStyle).toMatchObject({ width: 24, height: 24 });
      // All four exported RGBA icons are fully opaque; tinting turns them into squares.
      expect(iconStyle).not.toHaveProperty("tintColor");
      const selected = (tab.props.accessibilityState as { selected: boolean }).selected;
      expect(tab.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ backgroundColor: selected ? color.secondary : color.surface })]));
      const label = elements(tab).find(item => item.type === "Text")!;
      expect(label.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ color: selected ? color.onSecondary : color.foregroundMuted })]));
    }
    expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
    (tabs[1].props.onPress as () => void)();
    expect(harness.navigate).toHaveBeenCalledExactlyOnceWith("/orders");
  });
});
