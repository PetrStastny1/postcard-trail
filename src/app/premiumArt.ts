/**
 * The two large pictures of the premium look (docs/design/assets/ASSETS.md): the walnut table under the screens and
 * the torn old map under the route. They never hold up the first screen and are not part of the title's start payload
 * (brief §14, 1250 kB): they load after the first screen has held, as the title's second illustration does, and only
 * when both are decoded does `<html data-premium-art="ready">` switch the CSS from its drawn stand-ins (a wood
 * gradient, a paper tile with a torn edge) to them. A saved-data connection keeps the stand-ins.
 */
const pictures = ['table-background', 'route-strip'] as const

/**
 * How long after the page has loaded the pictures start: half the hold of the title's first illustration
 * (`--duration-title-shot`, 6 s), when the title starts fetching its second one (src/ui/titleScene.ts).
 */
const startAfterLoadMs = 3_000

/** The face of the question ribbon, which only the game screen uses; it comes in with the pictures (playScreen.ts). */
const gameFace = 'italic 700 16px "Premium Display"'

interface Connection {
  saveData?: boolean
}

export function loadPremiumArt(root: HTMLElement = document.documentElement): void {
  if ((navigator as Navigator & { connection?: Connection }).connection?.saveData) return
  const load = () => {
    // The game screen asks for its face itself as well, in case the player starts a game before this.
    void document.fonts.load(gameFace).catch(() => undefined)
    return Promise.all(
      pictures.map((name) => {
        const picture = new Image()
        picture.decoding = 'async'
        picture.src = `${import.meta.env.BASE_URL}premium/${name}.webp`
        return picture.decode()
      }),
    ).then(
      () => root.setAttribute('data-premium-art', 'ready'),
      // A picture that fails to load leaves the stand-ins, which look complete on their own.
      () => undefined,
    )
  }
  const whenIdle = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => void load(), { timeout: 2_000 }) : setTimeout(() => void load(), 200))
  const afterFirstScreen = () => setTimeout(whenIdle, startAfterLoadMs)
  if (document.readyState === 'complete') afterFirstScreen()
  else addEventListener('load', afterFirstScreen, { once: true })
}
