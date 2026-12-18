import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { AppButton } from "./AppButton";
import { AppTextInput } from "./AppTextInput";
import { RecipePhotoField } from "./RecipePhotoField";
import { CategoryPicker } from "./CategorySelector";
import { recipeFormSchema } from "../schemas/recipeSchema";
import { useTheme } from "../theme/ThemeContext";
import { spacing } from "../theme/tokens";

function toFormInput(recipe) {
  if (!recipe) {
    return {
      name: "",
      category: "",
      imageBase64: null,
      preparationTime: "",
      ingredients: "",
      instructions: "",
    };
  }
  return {
    name: recipe.name,
    category: recipe.category,
    imageBase64: recipe.imageBase64 || null,
    preparationTime: String(recipe.preparationTime),
    ingredients: recipe.ingredients.join("\n"),
    instructions: recipe.instructions.join("\n"),
  };
}

export function RecipeForm({
  mode,
  initialRecipe,
  saving = false,
  onCancel,
  onSubmit,
  onDelete,
  deleting = false,
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [values, setValues] = useState(function () {
    return toFormInput(initialRecipe);
  });
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const isAddMode = mode === "add";
  let heading = "Edit Recipe";
  let subtitle = "Update your recipe details.";
  let submitLabel = "Save Changes";
  if (isAddMode) {
    heading = "Add Recipe";
    subtitle = "Save a new recipe to your collection.";
    submitLabel = "Save Recipe";
  }

  function updateValue(field, value) {
    setValues(function (current) {
      return {
        ...current,
        [field]: value,
      };
    });
    setErrors(function (current) {
      return {
        ...current,
        [field]: undefined,
      };
    });
    setSubmitError("");
  }

  async function submitRecipe() {
    if (saving || deleting || preparingPhoto) return;
    setSubmitError("");
    const result = recipeFormSchema.safeParse(values);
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
      const draft = result.data;
      if (initialRecipe && draft.imageBase64 === initialRecipe.imageBase64) {
        delete draft.imageBase64;
      }
      await onSubmit(draft);
    } catch (error) {
      let message = "The recipe could not be saved. Try again.";
      if (error instanceof Error) {
        message = error.message;
      }
      setSubmitError(message);
    }
  }

  return (
    <View>
      <Text style={styles.heading}>{heading}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <AppTextInput
        label="Name"
        placeholder="e.g., Vegetable Pasta"
        value={values.name}
        onChangeText={updateValue.bind(null, "name")}
        error={errors.name}
        returnKeyType="next"
        maxLength={100}
      />

      <CategoryPicker
        selected={values.category}
        onSelect={updateValue.bind(null, "category")}
        error={errors.category}
      />

      <RecipePhotoField
        value={values.imageBase64}
        onChange={updateValue.bind(null, "imageBase64")}
        busy={preparingPhoto}
        setBusy={setPreparingPhoto}
        disabled={saving || deleting}
      />

      <AppTextInput
        label="Preparation Time (minutes)"
        placeholder="e.g., 25"
        value={values.preparationTime}
        onChangeText={updateValue.bind(null, "preparationTime")}
        error={errors.preparationTime}
        keyboardType="number-pad"
        returnKeyType="next"
        maxLength={5}
      />

      <AppTextInput
        label="Ingredients"
        placeholder="Enter ingredients, one per line"
        value={values.ingredients}
        onChangeText={updateValue.bind(null, "ingredients")}
        error={errors.ingredients}
        multiline
        textAlignVertical="top"
      />

      <AppTextInput
        label="Instructions"
        placeholder="Enter step-by-step instructions, one per line"
        value={values.instructions}
        onChangeText={updateValue.bind(null, "instructions")}
        error={errors.instructions}
        multiline
        textAlignVertical="top"
      />

      {Boolean(submitError) && (
        <Text accessibilityRole="alert" style={styles.submitError}>
          {submitError}
        </Text>
      )}

      <View style={styles.actions}>
        <AppButton
          label="Cancel"
          onPress={onCancel}
          disabled={saving || deleting || preparingPhoto}
          variant="outline"
          style={styles.action}
        />
        <AppButton
          label={submitLabel}
          onPress={submitRecipe}
          loading={saving}
          disabled={deleting || preparingPhoto}
          style={styles.action}
        />
      </View>

      {Boolean(onDelete) && (
        <AppButton
          label="Delete Recipe"
          onPress={onDelete}
          variant="danger"
          disabled={saving || preparingPhoto}
          loading={deleting}
          style={styles.deleteButton}
        />
      )}
    </View>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    heading: {
      color: colors.greenDark,
      fontSize: 27,
      fontWeight: "800",
      marginTop: spacing.sm,
    },

    subtitle: {
      color: colors.muted,
      fontSize: 14,
      marginTop: spacing.xs,
      marginBottom: spacing.lg,
    },

    actions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.sm,
    },

    action: {
      flex: 1,
    },

    deleteButton: {
      marginTop: spacing.sm,
    },

    submitError: {
      color: colors.error,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: spacing.md,
    },
  });
}
