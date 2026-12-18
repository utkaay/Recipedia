import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { AppButton } from "./AppButton";
import { AppScreen, PageHeader } from "./AppScreen";
import { useTheme } from "../theme/ThemeContext";
import { spacing } from "../theme/tokens";

export function RecoveryPage({ title, description, busy, children }) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  function backToLogin() {
    router.dismissTo("/login");
  }

  return (
    <AppScreen centered>
      <View style={styles.content}>
        <PageHeader>
          <Text style={styles.brand}>Recipedia</Text>
        </PageHeader>
        <Text accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
        <Text accessibilityRole="status" style={styles.body}>
          {description}
        </Text>
        {children}
        <AppButton
          label="Back to Login"
          onPress={backToLogin}
          disabled={Boolean(busy)}
          variant="outline"
          style={styles.back}
        />
      </View>
    </AppScreen>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    content: { width: "100%", maxWidth: 500, alignSelf: "center" },
    brand: { fontSize: 28, color: colors.greenDark, fontWeight: "900" },
    heading: {
      fontSize: 29,
      color: colors.greenDark,
      fontWeight: "800",
      marginTop: spacing.lg,
    },
    body: {
      fontSize: 16,
      lineHeight: 23,
      color: colors.ink,
      marginTop: spacing.sm,
      marginBottom: spacing.lg,
    },
    back: { marginTop: spacing.sm },
  });
}
