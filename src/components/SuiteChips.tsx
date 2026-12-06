import { useInsertionEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Chip, ChipToggle, installChipStyles } from '@unisim/sdk'
import { useEffectiveTheme } from '../stores/themeStore'

// The suite's Orbit chips (SDK chipStyles: slanted ends since 0.266.0) for the
// chips that are not tags or lists (James, 2026-12-06: "update remaining chips
// and check all are in Unisim style"). TagChip and ListChip were already the
// SDK's; these replace the hand-drawn rounded-full pills that were left: the
// To-do and People orders, Birthdays, the Notes template row, the map's kinds,
// the Map chip, Snooze's choices, Import's mode and the template name on a
// note. Each takes the theme's ground, as TagChip does.

/** A chip that picks or filters: lit while selected, with the SDK's tick. */
export function PickChip({ selected, icon, children, ...rest }: { selected: boolean; icon?: ReactNode; children: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed' | 'aria-checked'>) {
  const ground = useEffectiveTheme()
  return (
    <ChipToggle {...rest} selected={selected} icon={icon} ground={ground} className={`shrink-0 ${rest.className ?? ''}`}>
      {children}
    </ChipToggle>
  )
}

/** A chip that does something (opens the map): never lit, no tick. */
export function ActionChip({ icon, children, className = '', ...rest }: { icon?: ReactNode; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const ground = useEffectiveTheme()
  useInsertionEffect(() => installChipStyles(), [])
  return (
    <button type="button" {...rest} className={`u-chip shrink-0 ${className}`} data-u-ground={ground}>
      {icon != null && <span className="u-chip__icon" aria-hidden="true">{icon}</span>}
      {children}
    </button>
  )
}

/** A name, not a control (a note's template): the quiet hairline tag. */
export function LabelChip({ children }: { children: ReactNode }) {
  const ground = useEffectiveTheme()
  return (
    <Chip ground={ground} size="sm" quiet className="max-w-full shrink-0">
      <span className="min-w-0 truncate">{children}</span>
    </Chip>
  )
}
