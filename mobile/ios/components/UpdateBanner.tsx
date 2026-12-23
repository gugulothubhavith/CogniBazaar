import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { API, APP_VERSION, RELEASE_PLATFORM, colors, type Release } from "../theme";

export default function UpdateBanner() {
  const [release, setRelease] = useState<Release | null>(null);
  useEffect(() => {
    fetch(`${API}/api/releases/latest/${RELEASE_PLATFORM}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((r: Release | null) => {
        // Show only when the server advertises a newer version (admin-controlled).
        if (r?.version && r.version !== APP_VERSION) setRelease(r);
      })
      .catch(() => {});
  }, []);
  if (!release) return null;
  return (
    <View style={[styles.banner, release.mandatory && styles.bannerMandatory]}>
      <Text style={styles.bannerText}>
        {release.mandatory ? "Required update" : "Update available"} · v{release.version}
      </Text>
      <Pressable style={styles.bannerBtn}>
        <Text style={styles.bannerBtnText}>Update</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "#1c1430",
    borderWidth: 1,
    borderColor: "#7C3AED55",
  },
  bannerMandatory: { borderColor: "#ef4444", backgroundColor: "#2a1014" },
  bannerText: { color: "#e8e8f0", fontWeight: "600" },
  bannerBtn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  bannerBtnText: { color: "#fff", fontWeight: "700" },
});
