import { Stack } from "expo-router";
import { KeyboardProvider } from "../components/KeyboardLayout";

import { RecipeProvider } from "../context/RecipeContext";
import { SessionProvider, useSession } from "../context/SessionContext";
import { ThemeProvider, useTheme } from "../theme/ThemeContext";

function RootNavigator() {
  const { account } = useSession();
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: "none",
      }}
    >
      <Stack.Protected guard={!account} redirectTo="/home">
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="new-password" />
        <Stack.Screen name="register" />
      </Stack.Protected>

      <Stack.Protected guard={Boolean(account)} redirectTo="/login">
        <Stack.Screen name="home" />
        <Stack.Screen name="recipes" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="recipes/add" />
        <Stack.Screen name="recipes/details" />
      </Stack.Protected>
    </Stack>
  );
}

function RootLayout() {
  return (
    <KeyboardProvider>
      <SessionProvider>
        <ThemeProvider>
          <RecipeProvider>
            <RootNavigator />
          </RecipeProvider>
        </ThemeProvider>
      </SessionProvider>
    </KeyboardProvider>
  );
}

export default RootLayout;
