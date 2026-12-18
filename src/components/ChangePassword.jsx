import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";

import { AppButton } from "./AppButton";
import { AppTextInput } from "./AppTextInput";
import { useSession } from "../context/SessionContext";
import {
  resetPasswordSchema,
  verificationCodeSchema,
} from "../schemas/authSchemas";
import { useTheme } from "../theme/ThemeContext";
import { spacing } from "../theme/tokens";
import { maskEmail } from "../utils/maskEmail";

export function ChangePassword({ email }) {
  const { authorizedRequest, changePassword, isSubmitting } = useSession();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState("");
  const pending = useRef(false);
  const disabled = Boolean(busy || isSubmitting);

  useEffect(
    function () {
      if (!seconds) return;
      const timer = setTimeout(function () {
        setSeconds(seconds - 1);
      }, 1000);
      return function () {
        clearTimeout(timer);
      };
    },
    [seconds]
  );

  function clearForm() {
    setCodeSent(false);
    setCode("");
    setResetToken("");
    setNewPassword("");
    setConfirmPassword("");
    setSeconds(0);
    setError("");
  }

  function updateField(setter, value) {
    setter(value);
    setError("");
  }

  async function submit(action, operation) {
    if (pending.current || disabled) return;
    pending.current = true;
    setBusy(action);
    setSaved(false);
    setError("");
    try {
      await operation();
    } catch (failure) {
      if (failure.status === 410) clearForm();
      setError(failure.message);
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  async function sendCode() {
    const result = await authorizedRequest("/auth/password/code", {
      method: "POST",
      body: {},
    });
    setSeconds(result.retryAfter);
    setCode("");
    setCodeSent(true);
  }

  async function verifyCode() {
    const result = verificationCodeSchema.safeParse(code);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    const verification = await authorizedRequest("/auth/password/verify", {
      method: "POST",
      body: { code: result.data },
    });
    setResetToken(verification.resetToken);
    setSeconds(0);
    setCode("");
  }

  async function savePassword() {
    const result = resetPasswordSchema.safeParse({
      newPassword,
      confirmPassword,
    });
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    await changePassword(resetToken, result.data.newPassword);
    clearForm();
    setSaved(true);
  }

  function handleSend() {
    return submit("send", sendCode);
  }

  function handleVerify() {
    return submit("verify", verifyCode);
  }

  function handleSave() {
    return submit("save", savePassword);
  }

  function renderStep() {
    if (resetToken) {
      return (
        <>
          <Text accessibilityRole="status" style={styles.description}>
            Code verified. Choose a new password within five minutes.
          </Text>
          <AppTextInput
            key="newPassword"
            label="New password"
            value={newPassword}
            onChangeText={updateField.bind(null, setNewPassword)}
            placeholder="At least 8 characters"
            secureTextEntry
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!disabled}
          />
          <AppTextInput
            label="Confirm new password"
            value={confirmPassword}
            onChangeText={updateField.bind(null, setConfirmPassword)}
            secureTextEntry
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSave}
            editable={!disabled}
            error={error}
          />
          <AppButton
            label="Save New Password"
            onPress={handleSave}
            disabled={disabled}
            loading={busy === "save"}
          />
        </>
      );
    }

    if (codeSent) {
      let resend = "Resend Code";
      if (seconds) resend = "Resend in " + seconds + "s";
      return (
        <>
          <Text accessibilityRole="status" style={styles.description}>
            Enter the latest code sent to {maskEmail(email)}. It expires in 10 minutes.
          </Text>
          <AppTextInput
            key="code"
            label="Verification code"
            value={code}
            onChangeText={updateField.bind(null, setCode)}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
            editable={!disabled}
            style={styles.code}
            onSubmitEditing={handleVerify}
            error={error}
          />
          <AppButton
            label="Verify Code"
            onPress={handleVerify}
            loading={busy === "verify"}
            disabled={disabled}
          />
          <AppButton
            label={resend}
            variant="text"
            onPress={handleSend}
            loading={busy === "send"}
            disabled={Boolean(disabled || seconds)}
          />
        </>
      );
    }

    return (
      <>
        <Text style={styles.description}>
          Verify your email with a six-digit code sent to {maskEmail(email)}.
        </Text>
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {Boolean(saved) && (
          <Text accessibilityRole="status" style={styles.success}>
            Your password was changed. Other devices have been signed out.
          </Text>
        )}
        <AppButton
          label="Send Code to Email"
          onPress={handleSend}
          loading={busy === "send"}
          disabled={disabled}
        />
      </>
    );
  }

  return (
    <>
      {renderStep()}
      {Boolean(codeSent) && (
        <AppButton
          label="Cancel"
          variant="outline"
          onPress={clearForm}
          disabled={disabled}
          style={styles.cancel}
        />
      )}
    </>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    description: {
      color: colors.muted,
      fontSize: 14,
      lineHeight: 20,
      marginTop: spacing.xs,
      marginBottom: spacing.md,
    },
    code: { textAlign: "center", letterSpacing: 7, fontSize: 22 },
    cancel: { marginTop: spacing.sm },
    error: { color: colors.error, marginBottom: spacing.sm },
    success: { color: colors.greenDark, marginBottom: spacing.sm },
  });
}
