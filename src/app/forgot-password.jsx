import { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { StyleSheet } from "react-native";

import { request } from "../api/request";
import { AppButton } from "../components/AppButton";
import { AppTextInput } from "../components/AppTextInput";
import { RecoveryPage } from "../components/RecoveryPage";
import { useSession } from "../context/SessionContext";
import { emailSchema, verificationCodeSchema } from "../schemas/authSchemas";
import { maskEmail } from "../utils/maskEmail";

export function ForgotPasswordScreen() {
  const router = useRouter();
  const { setPasswordReset } = useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [seconds, setSeconds] = useState(0);
  const sending = useRef(false);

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

  function updateField(setter, value) {
    setter(value);
    setError("");
  }

  async function sendCode() {
    if (sending.current || seconds) return;
    const result = emailSchema.safeParse(email);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    sending.current = true;
    setBusy("send");
    setError("");
    try {
      await request("/auth/forgot-password", {
        method: "POST",
        body: { email: result.data },
      });
      setEmail(result.data);
      setCode("");
      setSeconds(60);
      setCodeSent(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      sending.current = false;
      setBusy("");
    }
  }

  async function verifyCode() {
    if (sending.current) return;
    const result = verificationCodeSchema.safeParse(code);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    sending.current = true;
    setBusy("verify");
    setError("");
    try {
      const { resetToken } = await request("/auth/verify-reset-code", {
        method: "POST",
        body: { email, code: result.data },
      });
      setPasswordReset({ email, resetToken });
      setCode("");
      router.replace("/new-password");
    } catch (failure) {
      setError(failure.message);
    } finally {
      sending.current = false;
      setBusy("");
    }
  }

  if (!codeSent) {
    return (
      <RecoveryPage
        title="Reset password"
        description="Enter your account email to request a six-digit code."
        busy={busy}
      >
        <AppTextInput
          key="email"
          label="Email"
          value={email}
          onChangeText={updateField.bind(null, setEmail)}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          placeholder="you@example.com"
          editable={!busy}
          onSubmitEditing={sendCode}
          error={error}
        />
        <AppButton
          label="Send Code"
          onPress={sendCode}
          loading={busy === "send"}
        />
      </RecoveryPage>
    );
  }

  let resend = "Resend Code";
  if (seconds) resend = "Resend in " + seconds + "s";
  return (
    <RecoveryPage
      title="Check your email"
      description={
        "If " +
        maskEmail(email) +
        " is registered, a code will arrive shortly. It expires in 10 minutes."
      }
      busy={busy}
    >
      <AppTextInput
        key="code"
        label="Verification code"
        value={code}
        onChangeText={updateField.bind(null, setCode)}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={6}
        editable={!busy}
        style={styles.code}
        onSubmitEditing={verifyCode}
        error={error}
      />
      <AppButton
        label="Verify Code"
        onPress={verifyCode}
        loading={busy === "verify"}
        disabled={Boolean(busy)}
      />
      <AppButton
        label={resend}
        onPress={sendCode}
        variant="text"
        disabled={Boolean(seconds || busy)}
        loading={busy === "send"}
      />
    </RecoveryPage>
  );
}

const styles = StyleSheet.create({
  code: { textAlign: "center", letterSpacing: 7, fontSize: 22 },
});

export default ForgotPasswordScreen;
