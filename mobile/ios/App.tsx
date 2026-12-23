import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { SafeAreaView, StyleSheet, Text, View } from "react-native";
import TabBar, { type TabKey } from "./components/TabBar";
import AccountScreen from "./screens/AccountScreen";
import CartScreen from "./screens/CartScreen";
import CatalogScreen from "./screens/CatalogScreen";
import SearchScreen from "./screens/SearchScreen";
import { API, colors, type CartItem, type Product } from "./theme";

export default function App() {
  const [tab, setTab] = useState<TabKey>("catalog");

  // Live catalog feed — preserved from the original single-screen app.
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Local cart state (in-memory useState cart with qty +/-).
  const [cart, setCart] = useState<CartItem[]>([]);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    fetch(`${API}/api/catalog/products?limit=24`)
      .then((r) => r.json())
      .then((d: { items: Product[] }) => setProducts(d.items ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const addToCart = useCallback((p: Product) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.product.id === p.id);
      if (existing) {
        return prev.map((ci) => (ci.product.id === p.id ? { ...ci, qty: ci.qty + 1 } : ci));
      }
      return [...prev, { product: p, qty: 1 }];
    });
  }, []);

  const changeQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((ci) => (ci.product.id === id ? { ...ci, qty: ci.qty + delta } : ci))
        .filter((ci) => ci.qty > 0),
    );
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((ci) => ci.product.id !== id));
  }, []);

  const cartCount = cart.reduce((sum, ci) => sum + ci.qty, 0);

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.logo}>
          Cogni<Text style={styles.logoAccent}>Bazaar</Text>
        </Text>
        <Text style={styles.sub}>The intelligent marketplace</Text>
      </View>

      <View style={{ flex: 1 }}>
        {tab === "catalog" && (
          <CatalogScreen
            products={products}
            loading={loading}
            error={error}
            onReload={load}
            onAdd={addToCart}
          />
        )}
        {tab === "search" && <SearchScreen products={products} onAdd={addToCart} />}
        {tab === "cart" && (
          <CartScreen cart={cart} onChangeQty={changeQty} onRemove={removeFromCart} />
        )}
        {tab === "account" && <AccountScreen />}
      </View>

      <TabBar active={tab} onChange={setTab} cartCount={cartCount} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  logo: { color: "#fff", fontSize: 26, fontWeight: "800" },
  logoAccent: { color: colors.accent },
  sub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
});
