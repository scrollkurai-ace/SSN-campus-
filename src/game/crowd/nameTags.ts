/** Shared mutable buffer of projected nearby NPC name pills (0 React re-renders per frame). */
export interface NameTag {
  name: string
  /** Normalized screen coords in 0..1 */
  x: number
  y: number
  /** Opacity faded cleanly between 6..9.5 m */
  alpha: number
  named: boolean
}

export const NAME_TAG_MAX = 6
export const NAME_TAG_REACH = 9.5

export const nameTags: NameTag[] = Array.from({ length: NAME_TAG_MAX }, () => ({
  name: '',
  x: -1,
  y: -1,
  alpha: 0,
  named: false,
}))
