import { useRouter } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";

import { AppButton } from "../components/AppButton";
import { AppScreen } from "../components/AppScreen";
import { spacing } from "../theme/tokens";
import { useTheme } from "../theme/ThemeContext";

export function WelcomeScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const router = useRouter();

  function getStarted() {
    router.replace("/login");
  }

return (
  <AppScreen centered>
    <View style={styles.content}>
      <Text style={styles.brand}>Recipedia</Text>
      <View style={styles.accent} />

      <View style={styles.taglineContainer}>
        <Text style={styles.tagline}>Your recipes.</Text>
        <Text style={styles.tagline}>Beautifully & organized.</Text>
      </View>

      <Image
        accessibilityLabel="A basket of fresh vegetables, herbs, and lemon"
        source={require('../../assets/images/produce-basket.png')}
        resizeMode="contain"
        style={styles.illustration}
      />

      <AppButton
        label="Get Started"
        onPress={getStarted}
        style={styles.button}
      />
    </View>
  </AppScreen>
);
}
export default WelcomeScreen;

function createStyles(colors) {
  return StyleSheet.create({
    content: {
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
    },

    brand: {
      color: colors.greenDark,
      fontSize: 44,
      fontWeight: "900",
      letterSpacing: -1.4,
      textAlign: "center",
    },

    accent: {
      width: 82,
      height: 4,
      backgroundColor: colors.terracotta,
      borderRadius: 4,
      marginTop: spacing.sm,
    },

    taglineContainer: {
      marginTop: spacing.lg,
      alignItems: "center",
    },

    tagline: {
      color: colors.greenDark,
      fontSize: 25,
      lineHeight: 30,
      fontWeight: "700",
      textAlign: "center",
    },

    illustration: {
      width: "100%",
      height: 250,
      marginVertical: spacing.md,
    },

    button: {
      width: "100%",
      minHeight: 54,
      borderRadius: 28,
    },
  });
}