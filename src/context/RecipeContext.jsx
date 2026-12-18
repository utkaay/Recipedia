import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { useSession } from "./SessionContext";

const RecipeContext = createContext(null);

function replaceRecipe(recipes, saved) {
  return recipes.map(function (item) {
    if (item.id === saved.id) return saved;
    return item;
  });
}

export function RecipeProvider({ children }) {
  const { account, authorizedRequest } = useSession();
  const userId = account && account.id;
  const [collection, setCollection] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const writeInProgress = useRef(false);
  let recipes = [];
  let error;
  let status = "loading";
  if (collection && collection.userId === userId) {
    recipes = collection.recipes;
    error = collection.error;
    status = collection.status;
  }

  useEffect(
    function () {
      let isCurrentLoad = true;
      if (!userId) return;

      async function loadRecipes() {
        try {
          const records = await authorizedRequest("/recipes");
          if (isCurrentLoad) {
            setCollection({ userId, recipes: records, status: "ready" });
          }
        } catch (loadError) {
          if (isCurrentLoad) {
            setCollection({
              userId,
              recipes: [],
              status: "error",
              error: loadError.message,
            });
          }
        }
      }

      loadRecipes();
      return function () {
        isCurrentLoad = false;
      };
    },
    [userId, authorizedRequest, retryCount]
  );

  function retryLoad() {
    setCollection(null);
    setRetryCount(function (count) {
      return count + 1;
    });
  }

  const loadRecipe = useCallback(
    async function (recipeId, signal) {
      let record;
      try {
        record = await authorizedRequest(
          "/recipes/" + encodeURIComponent(recipeId)
        );
      } catch (failure) {
        if (failure.status !== 404) throw failure;
      }
      if (signal.aborted) return;
      setCollection(function (previous) {
        if (!previous || previous.userId !== userId) return previous;
        const recipes = previous.recipes;
        if (!record) {
          const remaining = recipes.filter(function (item) {
            return item.id !== recipeId;
          });
          return { ...previous, recipes: remaining };
        }
        const exists = recipes.some(function (item) {
          return item.id === recipeId;
        });
        if (!exists) {
          return { ...previous, recipes: [...recipes, record] };
        }
        return { ...previous, recipes: replaceRecipe(recipes, record) };
      });
    },
    [authorizedRequest, userId]
  );

  async function saveRecipe(method, path, draft) {
    if (status !== "ready") {
      throw new Error(
        "Wait until recipes finish loading before making changes."
      );
    }
    if (writeInProgress.current) {
      throw new Error("A save is already in progress. Please wait.");
    }
    writeInProgress.current = true;
    setIsSaving(true);
    try {
      const saved = await authorizedRequest(path, { method, body: draft });
      setCollection(function (previous) {
        if (!previous || previous.userId !== userId) return previous;
        let nextRecipes;
        if (method === "POST") {
          nextRecipes = [...previous.recipes, saved];
        } else if (method === "PATCH") {
          nextRecipes = replaceRecipe(previous.recipes, saved);
        } else {
          nextRecipes = previous.recipes.filter(function (item) {
            return item.id !== saved.id;
          });
        }
        return { ...previous, recipes: nextRecipes };
      });
      return saved;
    } catch (failure) {
      if (failure.status === 404) retryLoad();
      throw failure;
    } finally {
      writeInProgress.current = false;
      setIsSaving(false);
    }
  }

  async function addRecipe(draft) {
    return saveRecipe("POST", "/recipes", draft);
  }

  async function updateRecipe(recipeId, draft) {
    await saveRecipe("PATCH", "/recipes/" + recipeId, draft);
  }

  async function deleteRecipe(recipeId) {
    await saveRecipe("DELETE", "/recipes/" + recipeId);
  }

  return (
    <RecipeContext.Provider
      value={{
        recipes,
        status,
        error,
        isSaving,
        retryLoad,
        loadRecipe,
        addRecipe,
        updateRecipe,
        deleteRecipe,
      }}
    >
      {children}
    </RecipeContext.Provider>
  );
}

export function useRecipes() {
  const context = useContext(RecipeContext);
  if (!context) {
    throw new Error("useRecipes must be used inside RecipeProvider.");
  }
  return context;
}
