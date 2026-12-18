import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { AppButton } from "../components/AppButton";
import { AppScreen } from "../components/AppScreen";
import { AppTopBar } from "../components/AppTopBar";
import { BottomNavigation } from "../components/BottomNavigation";
import { FeedbackState } from "../components/FeedbackState";
import { RECIPE_CATEGORIES } from "../data/recipeCategories";
import { useRecipes } from "../context/RecipeContext";
import { useSession } from "../context/SessionContext";
import { useTheme } from "../theme/ThemeContext";
import { corners, spacing } from "../theme/tokens";

const CATEGORY_ICONS = {
  Breakfast: "sunny-outline",
  Lunch: "leaf-outline",
  Dinner: "restaurant-outline",
  Dessert: "ice-cream-outline",
};

export function HomeScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const router = useRouter();
  const { account } = useSession();
  const { recipes, status, error, retryLoad } = useRecipes();

  const recipeCount = recipes.length;
  let recipeNoun = "recipes";
  if (recipeCount === 1) {
    recipeNoun = "recipe";
    }
    let greetingName = "cook";
    if (account && account.name) {
      greetingName = account.name;
      }

const categoryCounts = [];

for (let i = 0; i < RECIPE_CATEGORIES.length; i++) {
  const category = RECIPE_CATEGORIES[i];
  let count = 0;

  for (let j = 0; j < recipes.length; j++) {
    if (recipes[j].category === category) {
      count++;
    }
  }

  categoryCounts.push({
    category: category,
    count: count,
  });
}
 function browseRecipes() {
    router.replace("/recipes");
  }

  function openAddRecipe() {
    router.push("/recipes/add");
  }

  function renderContent() {
    if (status === "loading") {
      return (
        <FeedbackState
          title="Loading your recipes"
          message="Your collection will be ready in a moment."
          loading
        />
      );
    }

    if (status === "error") {
      let errorMessage = "Check your device storage and try again.";
      if (error) {
        errorMessage = error;
      }

      return (
        <FeedbackState
          title="Recipes could not be loaded"
          message={errorMessage}
          actionLabel="Retry"
          onAction={retryLoad}
        />
      );
    }

    const categoryRows = [];
    for (let i = 0; i < categoryCounts.length; i++) {
      const item = categoryCounts[i];

      categoryRows.push(
        <View key={item.category} style={styles.categoryRow}>
          <Ionicons
            name={CATEGORY_ICONS[item.category]}
            size={24}
            color={colors.terracotta}
          />
          <Text style={styles.categoryName}>{item.category}</Text>
          <Text style={styles.categoryCount}>{item.count}</Text>
        </View>
      );
    }

    return (
      <>
        <Text style={styles.total}>
          {recipeCount} {recipeNoun} total
        </Text>

        <View style={styles.categories}>{categoryRows}</View>

        <AppButton
          label="Browse Recipes"
          onPress={browseRecipes}
          style={styles.action}
        />
        <AppButton
          label="Add Recipe"
          onPress={openAddRecipe}
          variant="outline"
          style={styles.action}
        />
      </>
    );
  }

  return (
    <>
      <AppScreen bottomSpace>
        <AppTopBar />
        <Text style={styles.greeting}>Hello, {greetingName}!</Text>
        <Text style={styles.heading}>My Recipes</Text>
        {renderContent()}
      </AppScreen>
      <BottomNavigation />
    </>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    greeting: {
      color: colors.muted,
      fontSize: 15,
      marginTop: spacing.lg,
    },

    heading: {
      color: colors.greenDark,
      fontSize: 30,
      fontWeight: "800",
      marginTop: spacing.xs,
    },

    total: {
      color: colors.ink,
      fontSize: 17,
      marginTop: spacing.sm,
      marginBottom: spacing.md,
    },

    categories: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      marginBottom: spacing.lg,
    },

    categoryRow: {
      minHeight: 50,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },

    categoryName: {
      flex: 1,
      color: colors.greenDark,
      fontSize: 16,
      fontWeight: "700",
    },

    categoryCount: {
      color: colors.greenDark,
      fontSize: 16,
      fontWeight: "700",
    },

    action: {
      marginTop: spacing.sm,
      borderRadius: corners.pill,
      minHeight: 52,
    },
  });
}

export default HomeScreen;