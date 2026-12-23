import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, inr, type CartItem } from "../theme";

export default function CartScreen({
  cart,
  onChangeQty,
  onRemove,
}: {
  cart: CartItem[];
  onChangeQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
}) {
  const subtotal = cart.reduce((sum, ci) => sum + ci.product.price * ci.qty, 0);
  const count = cart.reduce((sum, ci) => sum + ci.qty, 0);

  if (cart.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyEmoji}>🛒</Text>
        <Text style={styles.emptyText}>Your cart is empty.</Text>
        <Text style={styles.emptySub}>Add items from the Catalog or Search tab.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={cart}
        keyExtractor={(ci) => ci.product.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.emoji}>{item.product.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.product.title}
              </Text>
              <Text style={styles.price}>{inr(item.product.price)}</Text>
            </View>
            <View style={styles.qtyBox}>
              <Pressable style={styles.qtyBtn} onPress={() => onChangeQty(item.product.id, -1)}>
                <Text style={styles.qtyBtnText}>−</Text>
              </Pressable>
              <Text style={styles.qtyVal}>{item.qty}</Text>
              <Pressable style={styles.qtyBtn} onPress={() => onChangeQty(item.product.id, 1)}>
                <Text style={styles.qtyBtnText}>+</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => onRemove(item.product.id)} hitSlop={8}>
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          </View>
        )}
      />
      <View style={styles.footer}>
        <View>
          <Text style={styles.footerLabel}>Subtotal · {count} item{count === 1 ? "" : "s"}</Text>
          <Text style={styles.footerTotal}>{inr(subtotal)}</Text>
        </View>
        <Pressable style={styles.checkoutBtn}>
          <Text style={styles.checkoutText}>Checkout</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: colors.text, fontSize: 18, fontWeight: "700" },
  emptySub: { color: colors.textMuted, fontSize: 13, marginTop: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  emoji: { fontSize: 30 },
  title: { color: colors.text, fontSize: 14, fontWeight: "700" },
  price: { color: colors.textBright, fontSize: 14, fontWeight: "800", marginTop: 4 },
  qtyBox: { flexDirection: "row", alignItems: "center", gap: 10 },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#1c1430",
    borderWidth: 1,
    borderColor: "#7C3AED55",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { color: colors.text, fontSize: 18, fontWeight: "800" },
  qtyVal: { color: colors.text, fontSize: 15, fontWeight: "700", minWidth: 18, textAlign: "center" },
  remove: { color: colors.textMuted, fontSize: 16, paddingHorizontal: 4 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    backgroundColor: colors.bg,
  },
  footerLabel: { color: colors.textMuted, fontSize: 12 },
  footerTotal: { color: colors.textBright, fontSize: 20, fontWeight: "800", marginTop: 2 },
  checkoutBtn: { backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12 },
  checkoutText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});
