import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import QRCode from 'qrcode'
import { uiChime } from '../env'
import { dropClick } from '../player'
import { toast } from '../game/session'

export const CREATOR_BMAC_URL = 'https://buymeacoffee.com/balan007'
export const CREATOR_UPI_ID = 'balanp212121@oksbi'
export const CREATOR_UPI_NAME = 'Balan'
export const COFFEE_TRANSACTION_NOTE = 'Support%20Back%20at%20SSN%20Campus'
export const COFFEE_DEFAULT_AMOUNT = 99
export const COFFEE_MIN_AMOUNT = 10
export const COFFEE_MAX_AMOUNT = 50000
export const COFFEE_NUDGE_KEY = 'ssn_coffee_nudge_v1'

export interface CoffeePreset {
  readonly amount: number
  readonly label: string
  readonly popular?: boolean
}

export const COFFEE_PRESETS: readonly CoffeePreset[] = [
  { amount: 29, label: 'Canteen Cutting Chai' },
  { amount: 49, label: 'Puff & Filter Coffee' },
  { amount: 99, label: 'Clock Tower Gang Treat', popular: true },
  { amount: 199, label: 'SSN Alumni Backer' },
]

export interface CoffeeNudgeStore {
  dismissedAt?: number
  supportedAt?: number
  shownCountSession?: number
}

const DAY_MS = 24 * 60 * 60 * 1000
export const DISMISS_COOLDOWN_MS = DAY_MS
export const SUPPORT_COOLDOWN_MS = 7 * DAY_MS

export function readCoffeeStore(): CoffeeNudgeStore {
  try {
    const raw = JSON.parse(localStorage.getItem(COFFEE_NUDGE_KEY) ?? 'null')
    if (raw && typeof raw === 'object') return raw as CoffeeNudgeStore
  } catch { /* ignore blocked storage */ }
  return {}
}

export function writeCoffeeStore(patch: Partial<CoffeeNudgeStore>): void {
  try {
    const prev = readCoffeeStore()
    localStorage.setItem(COFFEE_NUDGE_KEY, JSON.stringify({ ...prev, ...patch }))
  } catch { /* ignore blocked storage */ }
}

export function markCoffeeSupported(): void {
  writeCoffeeStore({ supportedAt: Date.now() })
}

export function clampCoffeeAmount(val: number): number {
  if (!Number.isFinite(val)) return COFFEE_DEFAULT_AMOUNT
  return Math.min(COFFEE_MAX_AMOUNT, Math.max(COFFEE_MIN_AMOUNT, Math.round(val)))
}

export function buildUpiUri(amount: number): string {
  const safe = clampCoffeeAmount(amount)
  return `upi://pay?pa=${CREATOR_UPI_ID}&pn=${encodeURIComponent(CREATOR_UPI_NAME)}&am=${safe}&cu=INR&tn=${COFFEE_TRANSACTION_NOTE}`
}

type Platform = 'android' | 'ios' | 'desktop'
function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent || ''
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  return 'desktop'
}

interface UpiApp {
  readonly id: string
  readonly name: string
  readonly pkg?: string
  readonly iosScheme?: string
}

const UPI_APPS: readonly UpiApp[] = [
  { id: 'gpay', name: 'Google Pay', pkg: 'com.google.android.apps.nbu.paisa.user', iosScheme: 'tez://upi/pay' },
  { id: 'phonepe', name: 'PhonePe', pkg: 'com.phonepe.app', iosScheme: 'phonepe://pay' },
  { id: 'paytm', name: 'Paytm', pkg: 'net.one97.paytm', iosScheme: 'paytmmp://pay' },
  { id: 'bhim', name: 'BHIM / Any UPI App' },
]

function buildAppHref(app: UpiApp, amount: number, platform: Platform): string {
  const safe = clampCoffeeAmount(amount)
  const query = `pa=${CREATOR_UPI_ID}&pn=${encodeURIComponent(CREATOR_UPI_NAME)}&am=${safe}&cu=INR&tn=${COFFEE_TRANSACTION_NOTE}`
  if (platform === 'android' && app.pkg) {
    return `intent://pay?${query}#Intent;scheme=upi;package=${app.pkg};end`
  }
  if (platform === 'ios' && app.iosScheme) {
    return `${app.iosScheme}?${query}`
  }
  return `upi://pay?${query}`
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* fall through to textarea copy */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.focus()
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export interface CoffeeSupportModalProps {
  onClose: () => void
}

/**
 * Nostalgic SSN Alumni "Grab Me a Coffee" support modal:
 * Global Buy Me a Coffee link + dynamic ₹10–₹50,000 UPI QR, OS-aware UPI deep links,
 * 1-tap copy with fallback + 2,600 ms toast, and inline Thank-You banner (7-day nudge cooldown).
 */
export function CoffeeSupportModal({ onClose }: CoffeeSupportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const qrCanvasRef = useRef<HTMLCanvasElement>(null)
  const [rawAmount, setRawAmount] = useState<string>(String(COFFEE_DEFAULT_AMOUNT))
  const [amount, setAmount] = useState<number>(COFFEE_DEFAULT_AMOUNT)
  const [thankYou, setThankYou] = useState(false)
  const [desktopHint, setDesktopHint] = useState<string>('')
  const [copyToast, setCopyToast] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const platform = useMemo(detectPlatform, [])

  const upiUri = useMemo(() => buildUpiUri(amount), [amount])

  useEffect(() => {
    const d = dialogRef.current
    if (d && !d.open) d.showModal()
    d?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true })
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
      d?.close()
    }
  }, [])

  // Render live 156×156 QR code synced to current UPI URI.
  useEffect(() => {
    const canvas = qrCanvasRef.current
    if (!canvas) return
    void QRCode.toCanvas(canvas, upiUri, {
      width: 156,
      margin: 1,
      color: { dark: '#072863', light: '#ffffff' },
    }).catch(() => { /* ignore canvas error */ })
  }, [upiUri])

  const revealThanks = () => {
    setThankYou(true)
    markCoffeeSupported()
  }

  const pickPreset = (val: number) => {
    uiChime('tap')
    setAmount(val)
    setRawAmount(String(val))
    setDesktopHint('')
  }

  const handleAmountChange = (value: string) => {
    setRawAmount(value)
    const num = Number(value)
    if (Number.isFinite(num) && value.trim() !== '') {
      setAmount(clampCoffeeAmount(num))
    }
  }

  const handleAmountBlur = () => {
    const clamped = clampCoffeeAmount(Number(rawAmount))
    setAmount(clamped)
    setRawAmount(String(clamped))
  }

  const handleCopy = async () => {
    const ok = await copyText(CREATOR_UPI_ID)
    uiChime('collect')
    revealThanks()
    setCopyToast(true)
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopyToast(false), 2600)
    toast({
      kind: 'note',
      title: ok ? 'UPI ID copied!' : `UPI ID: ${CREATOR_UPI_ID}`,
      text: 'balanp212121@oksbi — paste it in any UPI app.',
    })
  }

  const handleUpiClick = (app: UpiApp, e: MouseEvent<HTMLAnchorElement>) => {
    revealThanks()
    if (platform === 'desktop') {
      e.preventDefault()
      setDesktopHint(`On desktop, scan the QR code above or click Copy UPI ID to pay ₹${amount} via ${app.name}.`)
      uiChime('tap')
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="ssn-modal ssn-coffee-modal"
      aria-label="Grab Me a Coffee — Keep SSN Online"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => {
        e.stopPropagation()
        if (e.target !== dialogRef.current) return
        const r = dialogRef.current!.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
          dropClick(e.pointerId)
          onClose()
        }
      }}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="ssn-panel-in ssn-coffee-in">
        <header className="ssn-head">
          <h2>☕ Grab Me a Coffee — Keep SSN Online</h2>
          <button
            type="button"
            className="ssn-close"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onClose() }}
            aria-label="Close coffee support modal"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className="ssn-body ssn-coffee-body">
          {/* Inline Thank-You banner */}
          {thankYou && (
            <div className="ssn-coffee-thanks" role="status">
              Thank you for keeping SSN memories alive! 💛
            </div>
          )}

          {/* Section 1: Global Buy Me a Coffee */}
          <section className="ssn-coffee-sec">
            <a
              href={CREATOR_BMAC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="ssn-coffee-bmac"
              data-first
              onClick={revealThanks}
            >
              ☕ Buy Me a Coffee (Global)
            </a>
            <small className="ssn-coffee-sub">Cards, Apple Pay, Google Pay (Global) · Opens buymeacoffee.com</small>
          </section>

          <div className="ssn-coffee-divider"><span>OR PAY VIA UPI (INDIA)</span></div>

          {/* Section 2: SSN-themed presets + custom amount */}
          <section className="ssn-coffee-sec">
            <div className="ssn-coffee-presets" role="group" aria-label="Support amount presets">
              {COFFEE_PRESETS.map((p) => {
                const active = amount === p.amount
                return (
                  <button
                    key={p.amount}
                    type="button"
                    className="ssn-coffee-preset"
                    data-on={active || undefined}
                    aria-pressed={active}
                    onClick={() => pickPreset(p.amount)}
                  >
                    {p.popular && <em className="ssn-coffee-pop">Popular</em>}
                    <strong>₹{p.amount}</strong>
                    <span>{p.label}</span>
                  </button>
                )
              })}
            </div>

            <label className="ssn-coffee-custom">
              <span>Custom amount (₹{COFFEE_MIN_AMOUNT} – ₹{COFFEE_MAX_AMOUNT.toLocaleString('en-IN')})</span>
              <div className="ssn-coffee-input-wrap">
                <b>₹</b>
                <input
                  type="number"
                  min={COFFEE_MIN_AMOUNT}
                  max={COFFEE_MAX_AMOUNT}
                  inputMode="numeric"
                  value={rawAmount}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  onBlur={handleAmountBlur}
                />
              </div>
            </label>
          </section>

          {/* Section 3: Live 156×156 QR + OS-aware UPI deep links + Copy UPI */}
          <section className="ssn-coffee-upi">
            <div className="ssn-coffee-qr-box">
              <canvas ref={qrCanvasRef} width={156} height={156} aria-label={`UPI QR code for ₹${amount} to ${CREATOR_UPI_ID}`} />
              <small>Scan to pay <b>₹{amount}</b></small>
            </div>

            <div className="ssn-coffee-actions">
              <div className="ssn-coffee-upi-row">
                <code>{CREATOR_UPI_ID}</code>
                <button
                  type="button"
                  className="ssn-coffee-copy"
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => { e.stopPropagation(); void handleCopy() }}
                >
                  {copyToast ? 'Copied! ✓' : 'Copy UPI ID'}
                </button>
              </div>

              <div className="ssn-coffee-apps" role="group" aria-label="Open UPI app">
                {UPI_APPS.map((app) => (
                  <a
                    key={app.id}
                    href={buildAppHref(app, amount, platform)}
                    className="ssn-coffee-app"
                    onClick={(e) => handleUpiClick(app, e)}
                  >
                    {app.name}
                  </a>
                ))}
              </div>

              {desktopHint && (
                <p className="ssn-coffee-hint" role="status">{desktopHint}</p>
              )}
            </div>
          </section>

          <p className="ssn-coffee-foot">100% optional. Supports free hosting for this unofficial SSN alumni walk by {CREATOR_UPI_NAME} (Chemical Engineering, 2021–2025).</p>
        </div>
      </div>
    </dialog>
  )
}
