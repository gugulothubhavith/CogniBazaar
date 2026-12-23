import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

export type TabKey = "catalog" | "search" | "cart" | "account";

export const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "catalog", label: "Catalog", icon: "🛍️" },
  { key: "search", label: "Search", icon: "🔍" },
  { key: "cart", label: "Cart", icon: "🛒" },
  { key: "account", label: "Account", icon: "👤" },
];

export default function TabBar({
  active,
  onChange,
  cartCount,
}: {
  active: TabKey;
  onChange: (k: TabKey) => void;
  cartCount: number;
}) {
  return (
    <View style={styles.bar}>
      {TABS.map((t) => {
        const isActive = t.key === active;
        return (
          <Pressable key={t.key} style={styles.tab} onPress={() => onChange(t.key)}>
            <View>
              <Text style={[styles.icon, isActive && styles.iconActive]}>{t.icon}</Text>
              {t.key === "cart" && cartCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{cartCount > 9 ? "9+" : cartCount}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    backgroundColor: "#0d0d16",
    paddingBottom: 6,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: "center", gap: 3 },
  icon: { fontSize: 20, opacity: 0.55 },
  iconActive: { opacity: 1 },
  label: { color: colors.textMuted, fontSize: 11, fontWeight: "600" },
  labelActive: { color: colors.accent },
  badge: {
    position: "absolute",
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
});
