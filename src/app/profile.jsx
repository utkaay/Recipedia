import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AppButton } from "../components/AppButton";
import { AppScreen } from "../components/AppScreen";
import { AppTextInput } from "../components/AppTextInput";
import { AppTopBar } from "../components/AppTopBar";
import { BottomNavigation } from "../components/BottomNavigation";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useSession } from "../context/SessionContext";
import { changePasswordSchema } from "../schemas/authSchemas";
import { useTheme } from "../theme/ThemeContext";
import { corners, spacing } from "../theme/tokens";

export function ProfileScreen() {
  const router = useRouter();
  const { account, changePassword, deleteAccount, isSubmitting, logout } =
    useSession();
  const {
    selectedPalette,
    palettes,
    colors,
    selectPalette,
    isReady: isThemeReady,
  } = useTheme();
  const styles = createStyles(colors);

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [themeError, setThemeError] = useState("");
  const [isSavingTheme, setIsSavingTheme] = useState(false);
  const [showLogoutConfirmation, setShowLogoutConfirmation] = useState(false);

  const [showDeletion, setShowDeletion] = useState(false);
  const [deletionPassword, setDeletionPassword] = useState("");
  const [deletionError, setDeletionError] = useState("");

  const accountName = (account && account.name) || "Cook";
  const accountEmail = (account && account.email) || "";
  const avatarName = (account && account.name) || "R";

  function updatePassword(field, value) {
    setPasswords(function (current) {
      return { ...current, [field]: value };
    });

    if (fieldErrors[field]) {
      setFieldErrors(function (current) {
        return { ...current, [field]: undefined };
      });
    }

    if (passwordError) setPasswordError("");
    if (passwordSuccess) setPasswordSuccess("");
  }

  async function saveNewPassword() {
    if (isSubmitting) return;

    setPasswordError("");
    setPasswordSuccess("");

    const result = changePasswordSchema.safeParse(passwords);
    if (!result.success) {
      const nextErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});

    try {
      await changePassword(
        result.data.currentPassword,
        result.data.newPassword
      );
      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordSuccess("Your password was changed.");
    } catch (error) {
      let message = "Your password could not be changed. Try again.";
      if (error instanceof Error) {
        message = error.message;
      }
      setPasswordError(message);
    }
  }

  function cancelDeletion() {
    if (isSubmitting) return;
    setDeletionError("");
    setDeletionPassword("");
    setShowDeletion(false);
  }

  async function confirmDeletion() {
    if (isSubmitting) return;
    if (!deletionPassword) {
      setDeletionError("Enter your current password.");
      return;
    }
    setDeletionError("");
    try {
      await deleteAccount(deletionPassword);
      router.replace("/login");
    } catch (error) {
      setDeletionError(
        error.message || "Could not delete the account. Please try again."
      );
    }
  }

  async function choosePalette(paletteId) {
    if (!isThemeReady || isSavingTheme || paletteId === selectedPalette) return;

    setThemeError("");
    setIsSavingTheme(true);

    try {
      await selectPalette(paletteId);
    } catch (error) {
      let message = "Your theme could not be saved. Try again.";
      if (error instanceof Error) {
        message = error.message;
      }
      setThemeError(message);
    } finally {
      setIsSavingTheme(false);
    }
  }

  function confirmLogout() {
    setShowLogoutConfirmation(false);
    logout();
    router.replace("/login");
  }

  const isThemeDisabled = !isThemeReady || isSavingTheme;

  return (
    <>
      <AppScreen bottomSpace>
        <AppTopBar />
        <Text style={styles.heading}>Profile</Text>

        <View style={styles.accountCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {avatarName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.accountDetails}>
            <Text style={styles.accountName}>{accountName}</Text>
            <Text style={styles.accountEmail}>{accountEmail}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Theme</Text>
          <Text style={styles.sectionDescription}>
            Choose the color palette for your recipe notebook.
          </Text>

          {Object.entries(palettes).map(function ([paletteId, palette]) {
            const selected = paletteId === selectedPalette;
            let paletteName = paletteId;
            if (paletteId === "herb") {
              paletteName = "green";
            }

            return (
              <Pressable
                key={paletteId}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: selected,
                  disabled: isThemeDisabled,
                }}
                disabled={isThemeDisabled}
                onPress={choosePalette.bind(null, paletteId)}
                style={[
                  styles.paletteOption,
                  selected && styles.selectedPalette,
                ]}
              >
                <View
                  style={[
                    styles.paletteSwatch,
                    { backgroundColor: palette.colors.green },
                  ]}
                />
                <View style={styles.paletteCopy}>
                  <Text style={styles.paletteName}>{palette.name}</Text>
                  <Text style={styles.paletteSubtitle}>
                    Cream, {paletteName}, and warm accents
                  </Text>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    selected && styles.radioOuterSelected,
                  ]}
                >
                  {Boolean(selected) && <View style={styles.radioInner} />}
                </View>
              </Pressable>
            );
          })}

          {Boolean(themeError) && (
            <Text accessibilityRole="alert" style={styles.error}>
              {themeError}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Change Password</Text>

          <Text style={styles.sectionDescription}>
            Update your password for all devices.
          </Text>

          <AppTextInput
            label="Current password"
            value={passwords.currentPassword}
            onChangeText={updatePassword.bind(null, "currentPassword")}
            error={fieldErrors.currentPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
          />

          <AppTextInput
            label="New password"
            value={passwords.newPassword}
            onChangeText={updatePassword.bind(null, "newPassword")}
            error={fieldErrors.newPassword}
            placeholder="At least 8 characters"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
          />

          <AppTextInput
            label="Confirm new password"
            value={passwords.confirmPassword}
            onChangeText={updatePassword.bind(null, "confirmPassword")}
            error={fieldErrors.confirmPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={saveNewPassword}
          />

          {Boolean(passwordError) && (
            <Text accessibilityRole="alert" style={styles.error}>
              {passwordError}
            </Text>
          )}

          {Boolean(passwordSuccess) && (
            <Text accessibilityRole="status" style={styles.success}>
              {passwordSuccess}
            </Text>
          )}

          <AppButton
            label="Save New Password"
            onPress={saveNewPassword}
            loading={isSubmitting && !showDeletion}
          />
        </View>

        <View style={styles.logoutSection}>
          <Text style={styles.sectionTitle}>Log Out</Text>
          <Text style={styles.sectionDescription}>
            You can sign back in to your recipe collection later.
          </Text>
          <AppButton
            disabled={isSubmitting}
            label="Log Out"
            variant="danger"
            onPress={setShowLogoutConfirmation.bind(null, true)}
          />
        </View>
        <View style={styles.deleteSection}>
          <Text style={[styles.sectionTitle, styles.danger]}>
            Delete Account
          </Text>
          <Text style={styles.sectionDescription}>
            Permanently delete your account and all your recipes.
          </Text>
          <AppButton
            label="Delete Account"
            variant="danger"
            disabled={isSubmitting || isSavingTheme}
            onPress={setShowDeletion.bind(null, true)}
          />
        </View>
      </AppScreen>

      <BottomNavigation />

      <ConfirmDialog
        visible={showLogoutConfirmation}
        title="Log out of Recipedia?"
        message="You will return to the sign-in screen. Your recipes will stay saved in your account."
        confirmLabel="Log Out"
        onCancel={setShowLogoutConfirmation.bind(null, false)}
        onConfirm={confirmLogout}
      />
      <ConfirmDialog
        visible={showDeletion}
        title="Delete your account?"
        message="All your recipes will be permanently deleted. This cannot be undone."
        confirmLabel="Delete"
        busy={isSubmitting}
        onCancel={cancelDeletion}
        onConfirm={confirmDeletion}
      >
        <AppTextInput
          label="Confirm current password"
          value={deletionPassword}
          onChangeText={setDeletionPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          editable={!isSubmitting}
          error={deletionError}
        />
      </ConfirmDialog>
    </>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    heading: {
      color: colors.greenDark,
      fontSize: 29,
      fontWeight: "800",
      marginTop: spacing.lg,
      marginBottom: spacing.md,
    },

    accountCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: corners.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
    },

    avatar: {
      width: 54,
      height: 54,
      borderRadius: corners.pill,
      backgroundColor: colors.greenSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    avatarText: {
      color: colors.greenDark,
      fontSize: 24,
      fontWeight: "800",
    },

    accountDetails: {
      flex: 1,
      gap: spacing.xs,
    },

    accountName: {
      color: colors.greenDark,
      fontSize: 18,
      fontWeight: "700",
    },

    accountEmail: {
      color: colors.muted,
      fontSize: 14,
    },

    section: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: corners.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
    },

    sectionTitle: {
      color: colors.greenDark,
      fontSize: 19,
      fontWeight: "800",
    },

    sectionDescription: {
      color: colors.muted,
      fontSize: 14,
      lineHeight: 20,
      marginTop: spacing.xs,
      marginBottom: spacing.md,
    },

    paletteOption: {
      minHeight: 62,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      paddingHorizontal: spacing.sm,
      borderRadius: corners.md,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: spacing.sm,
    },

    selectedPalette: {
      borderColor: colors.green,
      backgroundColor: colors.surfaceGreen,
    },

    paletteSwatch: {
      width: 28,
      height: 28,
      borderRadius: corners.pill,
      borderWidth: 4,
      borderColor: colors.white,
    },

    paletteCopy: {
      flex: 1,
    },

    paletteName: {
      color: colors.greenDark,
      fontSize: 15,
      fontWeight: "700",
    },

    paletteSubtitle: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 2,
    },

    radioOuter: {
      width: 22,
      height: 22,
      borderRadius: corners.pill,
      borderWidth: 2,
      borderColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
    },

    radioOuterSelected: {
      borderColor: colors.green,
    },

    radioInner: {
      width: 10,
      height: 10,
      borderRadius: corners.pill,
      backgroundColor: colors.green,
    },

    danger: { color: colors.terracottaDark },
    deleteSection: {
      padding: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginBottom: spacing.lg,
    },
    logoutSection: {
      padding: spacing.md,
      marginBottom: spacing.lg,
    },

    error: {
      color: colors.error,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: spacing.sm,
    },

    success: {
      color: colors.greenDark,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: spacing.sm,
    },
  });
}

export default ProfileScreen;
