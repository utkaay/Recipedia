import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import { Link, useRouter } from "expo-router";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { AppButton } from "../components/AppButton";
import { AppScreen } from "../components/AppScreen";
import { useSession } from "../context/SessionContext";
import { loginSchema } from "../schemas/authSchemas";
import { spacing } from "../theme/tokens";
import { useTheme } from "../theme/ThemeContext";

export function LoginScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const brandSize = Math.min(40, width * 0.09);
  const { login, isSubmitting, accountDeleted, sessionExpired } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(
    (sessionExpired && "Your session has ended. Please sign in again.") || ""
  );

  const passwordInput = useRef(null);
  const [showPassword, setShowPassword] = useState(false);
  let eyeIcon = "eye-outline";
  let eyeLabel = "Show password";
  if (showPassword) {
    eyeIcon = "eye-off-outline";
    eyeLabel = "Hide password";
  }

  function togglePassword() {
    setShowPassword(function (visible) {
      return !visible;
    });
  }

  function focusPassword() {
    if (passwordInput.current) passwordInput.current.focus();
  }

  function updateField(field, setter, value) {
    setter(value);
    if (errors[field]) {
      setErrors(function (prev) {
        return { ...prev, [field]: undefined };
      });
    }
  }

  async function handleLogin() {
    if (isSubmitting) return;
    setFormError("");

    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      const nextErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});

    try {
      await login(result.data.email, result.data.password);
      router.replace("/home");
    } catch (error) {
      let message = "We could not sign you in. Try again.";
      if (error instanceof Error) {
        message = error.message;
      }
      setFormError(message);
    }
  }

  return (
    <AppScreen centered>
      <View style={styles.content}>
        <View style={styles.masthead}>
          <Image
            accessible={false}
            source={require("../../assets/images/lemon-herbs.png")}
            resizeMode="contain"
            style={styles.lemon}
          />
          <View style={styles.wordmark}>
            <Text
              maxFontSizeMultiplier={1.15}
              style={[styles.brand, { fontSize: brandSize }]}
            >
              Recipedia
            </Text>
            <View style={styles.accent} />
          </View>
          <Image
            accessible={false}
            source={require("../../assets/images/tomatoes-herbs.png")}
            resizeMode="contain"
            style={styles.tomatoes}
          />
        </View>

        <View style={styles.form}>
          <Text accessibilityRole="header" style={styles.heading}>
            Welcome back
          </Text>
          <Text style={styles.subtitle}>
            Sign in to your recipe collection.
          </Text>

          {Boolean(accountDeleted && !email && !formError) && (
            <Text accessibilityRole="status" style={styles.notice}>
              Your account and recipes have been deleted.
            </Text>
          )}

          <LoginField
            label="Email"
            icon="mail-outline"
            value={email}
            onChangeText={updateField.bind(null, "email", setEmail)}
            error={errors.email}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={focusPassword}
          />

          <LoginField
            passwordField
            inputRef={passwordInput}
            label="Password"
            icon="lock-closed-outline"
            value={password}
            onChangeText={updateField.bind(null, "password", setPassword)}
            error={errors.password}
            placeholder="Your password"
            secureTextEntry={!showPassword}
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={eyeLabel}
              onPress={togglePassword}
              style={styles.eye}
            >
              <Ionicons name={eyeIcon} size={21} color={colors.green} />
            </Pressable>
          </LoginField>

          {Boolean(formError) && (
            <Text accessibilityRole="alert" style={styles.error}>
              {formError}
            </Text>
          )}

          <AppButton
            label="Log In"
            onPress={handleLogin}
            loading={isSubmitting}
            style={styles.button}
          />
        </View>

        <View style={styles.registerRow}>
          <Text style={styles.bodyText}>New to Recipedia? </Text>
          <Link href="/register" style={styles.link}>
            Create an account
          </Link>
        </View>
      </View>
    </AppScreen>
  );
}

function LoginField({
  label,
  icon,
  error,
  inputRef,
  passwordField,
  children,
  ...props
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {Boolean(passwordField) && (
          <Link href="/forgot-password" style={styles.forgot}>
            Forgot Password?
          </Link>
        )}
      </View>
      <View
        style={[
          styles.inputRow,
          focused && styles.focused,
          Boolean(error) && styles.invalid,
        ]}
      >
        <Ionicons name={icon} size={20} color={colors.muted} />
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={error}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={colors.muted}
          selectionColor={colors.green}
          onFocus={setFocused.bind(null, true)}
          onBlur={setFocused.bind(null, false)}
          style={styles.input}
          {...props}
        />
        {children}
      </View>
      {Boolean(error) && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    content: {
      width: "100%",
      maxWidth: 440,
      alignSelf: "center",
    },
    masthead: {
      flexDirection: "row",
      marginHorizontal: -spacing.lg,
      alignItems: "center",
      minHeight: 160,
      paddingBottom: spacing.md,
    },
    lemon: {
      flex: 1,
      height: 130,
      transform: [{ translateX: -21 }, { rotate: "15deg" }, { scale: 1.27 }],
    },
    tomatoes: {
      flex: 1,
      height: 130,
      transform: [
        { translateX: -20 },
        { translateY: 26 },
        { rotate: "-24deg" },
        { scale: 1.27 },
      ],
    },
    wordmark: {
      alignItems: "center",
    },
    brand: {
      color: colors.greenDark,
      fontWeight: "900",
      letterSpacing: -1.4,
    },
    accent: {
      height: 4,
      width: 60,
      backgroundColor: colors.terracotta,
      borderRadius: 4,
      marginTop: spacing.sm,
    },
    form: {
      backgroundColor: colors.surface,
      borderColor: "#EBE6D7",
      borderWidth: 1,
      borderRadius: 26,
      boxShadow: "0 8px 24px rgba(78, 65, 27, 0.07)",
      paddingHorizontal: "6%",
      paddingVertical: 28,
    },
    heading: {
      color: colors.greenDark,
      fontSize: 28,
      fontWeight: "800",
      letterSpacing: -0.7,
      textAlign: "center",
    },
    subtitle: {
      color: colors.muted,
      textAlign: "center",
      fontSize: 15,
      lineHeight: 22,
      marginTop: spacing.xs,
      marginBottom: spacing.xs,
    },
    field: {
      marginTop: 20,
    },
    labelRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing.sm,
    },
    label: {
      color: colors.greenDark,
      fontSize: 15,
      fontWeight: "700",
    },
    forgot: {
      color: colors.terracottaDark,
      fontSize: 14,
      fontWeight: "600",
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 14,
      borderRadius: 14,
      borderColor: colors.border,
      borderWidth: 1,
      backgroundColor: colors.white,
    },
    focused: {
      borderColor: colors.green,
      boxShadow: "0 0 0 3px " + colors.surfaceGreen,
    },
    invalid: {
      borderColor: colors.error,
    },
    input: {
      flex: 1,
      minWidth: 0,
      minHeight: 52,
      paddingHorizontal: 10,
      paddingVertical: 12,
      fontSize: 16,
      color: colors.ink,
      outlineWidth: 0,
    },
    eye: {
      width: 44,
      minHeight: 48,
      justifyContent: "center",
      alignItems: "center",
    },
    notice: {
      color: colors.greenDark,
      textAlign: "center",
      marginTop: spacing.md,
      fontWeight: "600",
    },
    error: {
      color: colors.error,
      fontSize: 14,
      marginTop: spacing.sm,
    },
    button: {
      marginTop: 26,
      minHeight: 54,
      borderRadius: 28,
    },
    registerRow: {
      flexDirection: "row",
      justifyContent: "center",
      flexWrap: "wrap",
      marginTop: spacing.lg,
    },
    bodyText: {
      color: colors.ink,
      fontSize: 15,
    },
    link: {
      color: colors.green,
      fontSize: 15,
      fontWeight: "700",
      textDecorationLine: "underline",
    },
  });
}

export default LoginScreen;
