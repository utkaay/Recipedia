import { useEffect, useRef, useState } from "react";
import { Redirect, useRouter } from "expo-router";

import { request } from "../api/request";
import { AppButton } from "../components/AppButton";
import { AppTextInput } from "../components/AppTextInput";
import { RecoveryPage } from "../components/RecoveryPage";
import { useSession } from "../context/SessionContext";
import { resetPasswordSchema } from "../schemas/authSchemas";

export function NewPasswordScreen() {
  const router = useRouter();
  const { passwordReset, setPasswordReset } = useSession();
  const [verification, setVerification] = useState(passwordReset);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const sending = useRef(false);

  useEffect(
    function () {
      setPasswordReset(null);
    },
    [setPasswordReset]
  );

  function requestNewCode() {
    router.replace("/forgot-password");
  }

  function updateField(setter, value) {
    setter(value);
    setError("");
  }

  async function resetPassword() {
    if (sending.current || !verification) return;
    const validation = resetPasswordSchema.safeParse({
      newPassword,
      confirmPassword,
    });
    if (!validation.success) {
      setError(validation.error.issues[0].message);
      return;
    }
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      await request("/auth/reset-password", {
        method: "POST",
        body: { ...verification, newPassword },
      });
      setResult("done");
    } catch (failure) {
      if (failure.status !== 410) {
        setError(failure.message);
        return;
      }
      setResult("expired");
    } finally {
      sending.current = false;
      setBusy(false);
    }
    setVerification(null);
    setNewPassword("");
    setConfirmPassword("");
  }

  if (result === "done") {
    return (
      <RecoveryPage
        title="Password reset"
        description="Your password has been changed. Sign in with your new password."
      />
    );
  }

  if (result === "expired") {
    return (
      <RecoveryPage
        title="Verification expired"
        description="Request another code to reset your password."
      >
        <AppButton label="Request New Code" onPress={requestNewCode} />
      </RecoveryPage>
    );
  }

  if (!verification) return <Redirect href="/forgot-password" />;

  return (
    <RecoveryPage
      title="Create a new password"
      description="Code verified. Choose your new password within five minutes."
      busy={busy}
    >
      <AppTextInput
        label="New password"
        value={newPassword}
        onChangeText={updateField.bind(null, setNewPassword)}
        placeholder="At least 8 characters"
        autoComplete="new-password"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />
      <AppTextInput
        label="Confirm new password"
        value={confirmPassword}
        onChangeText={updateField.bind(null, setConfirmPassword)}
        autoComplete="new-password"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        returnKeyType="done"
        onSubmitEditing={resetPassword}
        error={error}
      />
      <AppButton
        label="Reset Password"
        onPress={resetPassword}
        loading={busy}
      />
    </RecoveryPage>
  );
}

export default NewPasswordScreen;
