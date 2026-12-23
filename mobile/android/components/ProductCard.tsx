import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, inr, type Product } from "../theme";

export default function ProductCard({
  item,
  onAdd,
}: {
  item: Product;
  onAdd?: (p: Product) => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.emoji}>{item.emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.brand}>
          {item.brand} · {item.rating.toFixed(1)}★
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{inr(item.price)}</Text>
          {item.discountPct > 0 && <Text style={styles.discount}>{item.discountPct}% off</Text>}
        </View>
      </View>
      {onAdd && (
        <Pressable style={styles.addBtn} onPress={() => onAdd(item)}>
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  emoji: { fontSize: 34 },
  title: { color: colors.text, fontSize: 15, fontWeight: "700" },
  brand: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  price: { color: colors.textBright, fontSize: 16, fontWeight: "800" },
  discount: { color: colors.success, fontSize: 12, fontWeight: "700" },
  addBtn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { color: "#fff", fontWeight: "700" },
});
