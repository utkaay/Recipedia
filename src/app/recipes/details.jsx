import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";

import { AppButton } from "../../components/AppButton";
import { AppScreen } from "../../components/AppScreen";
import { AppTopBar } from "../../components/AppTopBar";
import { BottomNavigation } from "../../components/BottomNavigation";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { FeedbackState } from "../../components/FeedbackState";
import { RecipeForm } from "../../components/RecipeForm";
import { useRecipes } from "../../context/RecipeContext";
import { useTheme } from "../../theme/ThemeContext";
import { corners, spacing } from "../../theme/tokens";

export function RecipeDetailsScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const router = useRouter();
  const params = useLocalSearchParams();
  let id = params.id;
  if (Array.isArray(id)) {
    id = id[0];
  }
  const {
    recipes,
    status,
    error,
    retryLoad,
    updateRecipe,
    deleteRecipe,
    isSaving,
  } = useRecipes();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const recipe = recipes.find(function (item) {
    return item.id === id;
  });

  function goBack() {
    if (editing && recipe) {
      cancelEdit();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/recipes");
    }
  }

  function editRecipe() {
    setEditing(true);
  }

  function cancelEdit() {
    if (!isSaving) setEditing(false);
  }

  async function saveChanges(draft) {
    await updateRecipe(id, draft);
    setEditing(false);
  }

  function showDeleteConfirmation() {
    setDeleteError("");
    setConfirmDelete(true);
  }

  function cancelDelete() {
    if (!isSaving) {
      setConfirmDelete(false);
    }
  }

  async function confirmRemoval() {
    if (!id || isSaving) return;
    setDeleteError("");
    try {
      await deleteRecipe(id);
      setConfirmDelete(false);
      router.replace("/recipes");
    } catch (deleteFailure) {
      let message = "The recipe could not be deleted. Try again.";
      if (deleteFailure instanceof Error) {
        message = deleteFailure.message;
      }
      setDeleteError(message);
    }
  }

  function backToRecipes() {
    router.replace("/recipes");
  }

  function renderContent() {
    if (status === "loading") {
      return <FeedbackState title="Loading recipe" loading />;
    }
    if (status === "error") {
      return (
        <FeedbackState
          title="Recipes could not be loaded"
          message={error}
          actionLabel="Retry"
          onAction={retryLoad}
        />
      );
    }
    if (!recipe) {
      return (
        <FeedbackState
          title="Recipe not found"
          message="It may have been deleted or is no longer in this account's collection."
          actionLabel="Back to Recipes"
          onAction={backToRecipes}
        />
      );
    }
    if (editing) {
      return (
        <RecipeForm
          mode="edit"
          initialRecipe={recipe}
          saving={isSaving}
          onCancel={cancelEdit}
          onSubmit={saveChanges}
          onDelete={showDeleteConfirmation}
          deleting={confirmDelete && isSaving}
        />
      );
    }
    return getRecipeDetails(recipe);
  }

  function getRecipeDetails(currentRecipe) {
    return (
      <>
        <View style={styles.titleBlock}>
          <View style={styles.recipeHeading}>
            <Text style={styles.title}>{currentRecipe.name}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.category}>{currentRecipe.category}</Text>
              <View style={styles.separator} />
              <Text style={styles.time}>
                {currentRecipe.preparationTime} min
              </Text>
            </View>
          </View>
          {Boolean(!currentRecipe.imageBase64) && (
            <Image
              accessibilityLabel="A lemon with fresh herbs"
              source={require("../../../assets/images/lemon-herbs.png")}
              resizeMode="contain"
              style={styles.lemon}
            />
          )}
        </View>
        {Boolean(currentRecipe.imageBase64) && (
          <Image
            accessibilityLabel={currentRecipe.name + " photo"}
            source={{
              uri: "data:image/jpeg;base64," + currentRecipe.imageBase64,
            }}
            resizeMode="contain"
            style={styles.photo}
          />
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ingredients</Text>
          {currentRecipe.ingredients.map(function (ingredient, index) {
            return (
              <View
                key={`${currentRecipe.id}-ingredient-${index}`}
                style={styles.listItem}
              >
                <View style={styles.bullet} />
                <Text style={styles.bodyText}>{ingredient}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Instructions</Text>
          {currentRecipe.instructions.map(function (instruction, index) {
            return (
              <View
                key={`${currentRecipe.id}-step-${index}`}
                style={styles.stepRow}
              >
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <Text style={styles.bodyText}>{instruction}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.actions}>
          <AppButton
            label="Edit"
            variant="outline"
            onPress={editRecipe}
            style={styles.action}
          />
          <AppButton
            label="Delete"
            variant="danger"
            onPress={showDeleteConfirmation}
            style={styles.action}
          />
        </View>
      </>
    );
  }

  return (
    <>
      <AppScreen key={String(editing)} bottomSpace>
        <AppTopBar showBack onBack={goBack} />
        {renderContent()}
      </AppScreen>
      <BottomNavigation />
      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this recipe?"
        message={
          deleteError || "This recipe will be removed from your collection."
        }
        confirmLabel="Delete"
        busy={isSaving}
        onCancel={cancelDelete}
        onConfirm={confirmRemoval}
      />
    </>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    titleBlock: {
      minHeight: 118,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },

    recipeHeading: {
      flex: 1,
    },

    title: {
      color: colors.greenDark,
      fontSize: 27,
      lineHeight: 33,
      fontWeight: "800",
    },

    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      marginTop: spacing.sm,
    },

    category: {
      color: colors.greenDark,
      fontSize: 14,
      fontWeight: "700",
    },

    separator: {
      width: 1,
      height: 16,
      backgroundColor: colors.border,
    },

    time: {
      color: colors.ink,
      fontSize: 14,
    },

    photo: {
      width: "100%",
      height: 240,
      borderRadius: corners.md,
      backgroundColor: colors.surfaceGreen,
      marginBottom: spacing.md,
    },

    lemon: {
      width: 104,
      height: 104,
      marginRight: -spacing.sm,
    },

    section: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      paddingTop: spacing.md,
      marginTop: spacing.sm,
      paddingBottom: spacing.sm,
    },

    sectionTitle: {
      color: colors.greenDark,
      fontSize: 20,
      fontWeight: "800",
      marginBottom: spacing.sm,
    },

    listItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },

    bullet: {
      width: 7,
      height: 7,
      borderRadius: corners.pill,
      backgroundColor: colors.green,
      marginTop: 7,
    },

    bodyText: {
      flex: 1,
      color: colors.ink,
      fontSize: 15,
      lineHeight: 22,
    },

    stepRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },

    stepNumber: {
      width: 26,
      height: 26,
      borderRadius: corners.pill,
      backgroundColor: colors.greenSoft,
      alignItems: "center",
      justifyContent: "center",
    },

    stepNumberText: {
      color: colors.greenDark,
      fontSize: 14,
      fontWeight: "800",
    },

    actions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.md,
      marginBottom: spacing.lg,
    },

    action: {
      flex: 1,
      borderRadius: corners.pill,
    },
  });
}

export default RecipeDetailsScreen;
