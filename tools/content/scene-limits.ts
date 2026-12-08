/** Size and byte limits of the scenes in `public/scenes/`, shared by the generator and the validator (BRIEF §9, §14). */
export const sceneSize = 1024
/** A delivered illustration, encoded at the quality its own sharpness needs (SSIMULACRA 2 at least 70, BRIEF §9). */
export const maxFinalSceneBytes = 350_000
/** A generated placeholder, listed in `public/scenes/placeholders.json`. */
export const maxPlaceholderSceneBytes = 150_000
