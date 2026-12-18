import { useRouter } from "expo-router";

import { AppScreen } from "../../components/AppScreen";
import { AppTopBar } from "../../components/AppTopBar";
import { BottomNavigation } from "../../components/BottomNavigation";
import { FeedbackState } from "../../components/FeedbackState";
import { RecipeForm } from "../../components/RecipeForm";
import { useRecipes } from "../../context/RecipeContext";

export function AddRecipeScreen() {
  const router = useRouter();
  const { status, error, retryLoad, addRecipe, isSaving } = useRecipes();

  async function saveRecipe(draft) {
    const savedRecipe = await addRecipe(draft);
    router.replace({
      pathname: "/recipes/details",
      params: { id: savedRecipe.id },
    });
  }

  function goToRecipes() {
    router.replace("/recipes");
  }

  function renderContent() {
    if (status === "loading") {
      return <FeedbackState title="Preparing your recipe form" loading />;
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

    return (
      <RecipeForm
        mode="add"
        saving={isSaving}
        onCancel={goToRecipes}
        onSubmit={saveRecipe}
      />
    );
  }

  return (
    <>
      <AppScreen bottomSpace>
        <AppTopBar showBack onBack={goToRecipes} />
        {renderContent()}
      </AppScreen>
      <BottomNavigation />
    </>
  );
}

export default AddRecipeScreen;
