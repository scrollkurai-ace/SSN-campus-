import type { ComponentType } from 'react'

/** World units are metres. x = east, z = south, y = up. */
export type P2 = [x: number, z: number]
export type P3 = [x: number, y: number, z: number]
export type Confidence = 'confirmed' | 'inferred' | 'unknown'
export type Weather = 'clear' | 'fog' | 'rain'
export type Quality = 'low' | 'medium' | 'high'

/** A named spot used by the minimap, fast travel, tour and quests. */
export interface Place {
  id: string
  name: string
  kind: 'gate' | 'academic' | 'hostel' | 'food' | 'library' | 'sport' | 'open' | 'other'
  /** Safe standing position for fast travel. */
  spawn: P3
  /** Facing in radians about y; 0 looks toward -z (north). */
  heading: number
  confidence: Confidence
  blurb: string
}

/** Interiors sit in place inside their building shell and mount when the player is near. */
export interface InteriorModule {
  buildingId: string
  Component: ComponentType
}

export interface Interactable {
  id: string
  position: P3
  radius: number
  /** Counts as this many metres nearer when things compete, so a person on a bench is not lost to the bench. */
  pull?: number
  label: string
  onInteract: () => void
}
