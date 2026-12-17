/**
 * The two large pictures of the premium look (docs/design/assets/ASSETS.md): the walnut table under the screens and
 * the torn old map under the route. They never hold up the first screen: they load once the page has loaded and the
 * browser is idle, and only when both are decoded does `<html data-premium-art="ready">` switch the CSS from its
 * drawn stand-ins (a wood gradient, a paper tile with a torn edge) to them. A saved-data connection keeps the stand-ins.
 */
const pictures = ['table-background', 'route-strip'] as const

interface Connection {
  saveData?: boolean
}

export function loadPremiumArt(root: HTMLElement = document.documentElement): void {
  if ((navigator as Navigator & { connection?: Connection }).connection?.saveData) return
  const load = () =>
    Promise.all(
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
  const whenIdle = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => void load(), { timeout: 2_000 }) : setTimeout(() => void load(), 200))
  if (document.readyState === 'complete') whenIdle()
  else addEventListener('load', whenIdle, { once: true })
}
