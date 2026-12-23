import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text } from "react-native";
import ProductCard from "../components/ProductCard";
import UpdateBanner from "../components/UpdateBanner";
import { colors, type Product } from "../theme";

export default function CatalogScreen({
  products,
  loading,
  error,
  onReload,
  onAdd,
}: {
  products: Product[];
  loading: boolean;
  error: boolean;
  onReload: () => void;
  onAdd: (p: Product) => void;
}) {
  if (loading) return <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />;
  if (error) return <Text style={styles.error}>Can't reach the API. Start it on :4000.</Text>;
  return (
    <FlatList
      data={products}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={<UpdateBanner />}
      renderItem={({ item }) => <ProductCard item={item} onAdd={onAdd} />}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onReload} tintColor={colors.accent} />}
    />
  );
}

const styles = StyleSheet.create({
  error: { color: colors.error, textAlign: "center", marginTop: 40, paddingHorizontal: 24 },
});
