export interface WardrobeRecipe {
  id: string;
  title: string;
  character: "lucia" | "jason" | "both";
  method: "save-garage" | "in-game-glitch";
  patchStatus: string;
  summary: string;
  requiredItems?: Array<{ store: string; item: string; variant?: string }>;
  steps: string[];
  limitations: string[];
  tags: string[];
}

export const WARDROBE_RECIPES: WardrobeRecipe[] = [
  {
    id: "save-garage-wardrobe-tab",
    title: "Save Garage — Wardrobe & Gear Outfit Injection (Recommended)",
    character: "both",
    method: "save-garage",
    patchStatus: "Active — Story Mode only (PS5 via Data Transfer / Xbox via cloud saves)",
    summary:
      "Add unlocked, store, or hidden wardrobe pieces and saved outfit slots directly into Lucia or Jason's Story Mode save using Save Garage's Wardrobe and Gear tab.",
    steps: [
      "Create a manual Story Mode save in GTA VI and transfer it to your computer via Save Garage.",
      "Back up the downloaded save directory first (use create_save_backup so you have a SHA-256 verified clean copy).",
      "Open the save in Save Garage and navigate to the Wardrobe and Gear tab.",
      "Unlock desired garments or paste an SG2-L-... (Lucia) / SG2-J-... (Jason) outfit share code into an empty saved outfit slot.",
      "Disable PS Plus Auto-Sync for GTA VI on your PS5, close the game, and delete the existing console save so CE-120064-3 does not block the transfer.",
      "Transfer the edited save back via PS5 Data Transfer, load Story Mode, and walk up to any safehouse wardrobe to equip the injected outfit.",
    ],
    limitations: [
      "Strictly offline Story Mode — does not apply to GTA Online and does not unlock PlayStation trophies.",
      "Non-clothing experimental edits (some hairstyles, tattoos, body sliders, or NPC swaps) may occasionally reset or conflict after major patches.",
    ],
    tags: ["save-garage", "lucia", "jason", "wardrobe", "sg2", "outfits", "story-mode"],
  },
  {
    id: "lucia-post-1031-wardrobe-bed",
    title: "Lucia In-Game Wardrobe Layering Workaround (Post-Patch 1.0.3.1)",
    character: "lucia",
    method: "in-game-glitch",
    patchStatus:
      "Post-Patch 1.0.3.1 workaround (December 2026); earlier store/trunk glitches were patched on Dec 8, 2026",
    summary:
      "In-game clothing-layering sequence using four specific store items plus Lucia's apartment bed Rest interaction to trigger conflicting wardrobe layers without external save editing.",
    requiredItems: [
      { store: "Suburban", item: "Mesh Top", variant: "Black" },
      { store: "The Wonder Whale", item: "T-Shirt Dress", variant: "Pink" },
      { store: "Ferruccio Tucci", item: "Black Turtleneck Bodysuit" },
      { store: "Bargain World", item: "Denim Jacket", variant: "Two-Tone Indigo" },
    ],
    steps: [
      "Purchase all four required garments from their respective in-game stores.",
      "Return to Lucia's apartment and open the wardrobe.",
      "Equip the items in this exact order: (1) Black Mesh Top, (2) Pink T-Shirt Dress, (3) Black Turtleneck Bodysuit, (4) Two-Tone Indigo Denim Jacket.",
      "Exit the wardrobe, walk to the apartment bed, and choose Rest.",
      "Stand back up immediately without advancing time; the conflicting layers trigger the wardrobe mesh glitch.",
    ],
    limitations: [
      "Primarily stable only inside the apartment — stepping outside or switching outfit presets usually resets the character model.",
      "Rockstar periodically pushes background hotfixes that alter clothing layer rules, so this sequence can break without notice.",
    ],
    tags: ["lucia", "glitch", "wardrobe", "topless", "patch-1.0.3.1", "in-game", "bed"],
  },
];

export function searchWardrobeRecipes(options: {
  query?: string;
  character?: "lucia" | "jason" | "both";
  method?: "save-garage" | "in-game-glitch";
}): WardrobeRecipe[] {
  const q = options.query?.trim().toLowerCase() ?? "";

  return WARDROBE_RECIPES.filter((recipe) => {
    if (
      options.character &&
      options.character !== "both" &&
      recipe.character !== "both" &&
      recipe.character !== options.character
    ) {
      return false;
    }
    if (options.method && recipe.method !== options.method) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      recipe.id,
      recipe.title,
      recipe.summary,
      recipe.patchStatus,
      ...recipe.tags,
      ...recipe.steps,
    ]
      .join(" ")
      .toLowerCase();

    // Handle common typos like "tooled" -> "topless"
    const normalizedQuery = q.replace(/\btooled\b/g, "topless");
    return normalizedQuery
      .split(/\s+/)
      .filter(Boolean)
      .some((token) => haystack.includes(token));
  });
}
