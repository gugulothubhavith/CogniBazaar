import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  APP_VERSION,
  type VerificationResult,
  colors,
  DOC_TYPE_LABELS,
  inr,
  verifyDocument,
} from "../theme";

// Static profile + links mirroring the storefront account center (apps/web/app/account).
const USER = { name: "Aarav Sharma", email: "aarav@cognibazaar.dev", tier: "Prime" };

const STATS = [
  { label: "Total orders", value: "12" },
  { label: "Wishlist", value: "8" },
  { label: "Addresses", value: "3" },
  { label: "Membership", value: USER.tier },
];

const LINKS = [
  { icon: "📦", label: "My orders" },
  { icon: "❤️", label: "Wishlist" },
  { icon: "📍", label: "Addresses" },
  { icon: "💳", label: "Cards & wallet" },
  { icon: "👤", label: "Profile" },
  { icon: "🔔", label: "Notifications" },
  { icon: "🛡️", label: "Privacy & security" },
  { icon: "🌐", label: "Language & region" },
  { icon: "📱", label: "Devices" },
  { icon: "⭐", label: "Reviews" },
];

// Document Verification — mirrors the web storefront's public /verify/<hash>
// portal. Every CogniBazaar invoice / AWB label / certificate carries a QR code
// and a "CBV-…" code; entering it here confirms the document is authentic and
// its digital signature is intact. No sign-in required.
function VerifyCard() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(await verifyDocument(code));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const authentic = !!result?.valid && !!result?.signatureValid;

  return (
    <View style={styles.verifyCard}>
      <Text style={styles.sectionTitle}>🛡️ Verify a document</Text>
      <Text style={styles.sectionHint}>
        Enter the CBV- code from any CogniBazaar invoice, AWB label or certificate.
      </Text>
      <View style={styles.verifyRow}>
        <TextInput
          style={styles.input}
          placeholder="CBV-XXXXXXXX…"
          placeholderTextColor={colors.textMuted}
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={run}
        />
        <Pressable style={styles.verifyBtn} onPress={run} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.verifyBtnText}>Verify</Text>
          )}
        </Pressable>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {result ? (
        !result.valid ? (
          <View style={[styles.resultBox, styles.resultBad]}>
            <Text style={styles.resultBadText}>✕ No matching document found</Text>
            <Text style={styles.resultSub}>This code may be forged or mistyped.</Text>
          </View>
        ) : (
          <View style={[styles.resultBox, authentic ? styles.resultOk : styles.resultWarn]}>
            <Text style={[styles.resultBadge, authentic ? styles.badgeOk : styles.badgeWarn]}>
              {authentic ? "✓ Authentic & Verified" : "⚠ Found — signature mismatch"}
            </Text>
            <Row k="Document" v={DOC_TYPE_LABELS[result.type ?? ""] ?? result.type ?? "—"} />
            <Row k="Number" v={result.number ?? "—"} />
            <Row k="Status" v={result.status ?? "—"} />
            {result.seller ? <Row k="Seller" v={result.seller} /> : null}
            {result.customer ? <Row k="Customer" v={result.customer} /> : null}
            {typeof result.total === "number" ? <Row k="Total" v={inr(result.total)} /> : null}
            <Text style={styles.sigLine}>
              Digital signature{" "}
              {result.signatureValid ? "valid — contents unaltered." : "INVALID — possibly tampered."}
            </Text>
          </View>
        )
      ) : null}
    </View>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvKey}>{k}</Text>
      <Text style={styles.kvVal}>{v}</Text>
    </View>
  );
}

export default function AccountScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{USER.name.charAt(0)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Hi, {USER.name.split(" ")[0]} 👋</Text>
          <Text style={styles.email}>{USER.email}</Text>
        </View>
        <View style={styles.tierBadge}>
          <Text style={styles.tierText}>{USER.tier}</Text>
        </View>
      </View>

      <View style={styles.statsGrid}>
        {STATS.map((s) => (
          <View key={s.label} style={styles.statCard}>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <VerifyCard />

      <View style={styles.linksCard}>
        {LINKS.map((l, i) => (
          <Pressable key={l.label} style={[styles.linkRow, i < LINKS.length - 1 && styles.linkDivider]}>
            <Text style={styles.linkIcon}>{l.icon}</Text>
            <Text style={styles.linkLabel}>{l.label}</Text>
            <Text style={styles.linkChevron}>›</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.version}>CogniBazaar · v{APP_VERSION}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
  name: { color: colors.text, fontSize: 18, fontWeight: "800" },
  email: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  tierBadge: { backgroundColor: "#1c1430", borderWidth: 1, borderColor: "#7C3AED55", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  tierText: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  statCard: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  statValue: { color: colors.text, fontSize: 22, fontWeight: "800" },
  statLabel: { color: colors.textMuted, fontSize: 13, marginTop: 4 },

  // Verify card
  verifyCard: {
    marginTop: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  sectionHint: { color: colors.textMuted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  verifyRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
  },
  verifyBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 84,
  },
  verifyBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  errorText: { color: colors.error, fontSize: 13, marginTop: 10 },
  resultBox: { marginTop: 12, padding: 12, borderRadius: 12, borderWidth: 1 },
  resultOk: { backgroundColor: "#0f2a1e", borderColor: "#34d39955" },
  resultWarn: { backgroundColor: "#2a230f", borderColor: "#f5c51855" },
  resultBad: { backgroundColor: "#2a0f14", borderColor: "#f8717155" },
  resultBadge: { fontSize: 14, fontWeight: "800", marginBottom: 8 },
  badgeOk: { color: colors.success },
  badgeWarn: { color: "#f5c518" },
  resultBadText: { color: colors.error, fontSize: 14, fontWeight: "800" },
  resultSub: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  kv: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  kvKey: { color: colors.textMuted, fontSize: 13 },
  kvVal: { color: colors.text, fontSize: 13, fontWeight: "600", flexShrink: 1, textAlign: "right", marginLeft: 12 },
  sigLine: { color: colors.textMuted, fontSize: 12, marginTop: 8, lineHeight: 17 },

  linksCard: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    overflow: "hidden",
  },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  linkDivider: { borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
  linkIcon: { fontSize: 18 },
  linkLabel: { color: colors.text, fontSize: 15, fontWeight: "600", flex: 1 },
  linkChevron: { color: colors.textMuted, fontSize: 22, fontWeight: "300" },
  version: { color: colors.textMuted, fontSize: 12, textAlign: "center", marginTop: 24 },
});
