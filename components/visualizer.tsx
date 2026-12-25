'use client'

import { memo, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

type VisualizerProps = {
  analyser: AnalyserNode | null
  active: boolean
  className?: string
}

const BAR_WIDTH = 3
const BAR_GAP = 4
const BAR_STEP = BAR_WIDTH + BAR_GAP
const BAR_MIN_HEIGHT = 2
const PADDING = 2

export const Visualizer = memo(function Visualizer({ analyser, active, className }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const styles = getComputedStyle(document.documentElement)
    const accent = styles.getPropertyValue('--accent').trim() || '#f2a03d'
    const foreground = styles.getPropertyValue('--foreground').trim() || '#f1ece2'

    let frame = 0
    let width = 0
    let height = 0
    let spectrum = new Uint8Array(0)

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const paint = (levels: Float32Array | null) => {
      context.clearRect(0, 0, width, height)
      const count = Math.max(6, Math.floor(width / BAR_STEP))
      const offset = (width - (count * BAR_STEP - BAR_GAP)) / 2
      const usable = Math.max(1, height - PADDING * 2 - BAR_MIN_HEIGHT)

      for (let index = 0; index < count; index += 1) {
        const level = levels ? levels[index] : 0
        const barHeight = BAR_MIN_HEIGHT + level * usable
        const x = offset + index * BAR_STEP
        const y = height - PADDING - barHeight
        context.globalAlpha = levels ? 0.3 + level * 0.7 : 0.2
        context.fillStyle = levels ? accent : foreground
        context.beginPath()
        if (typeof context.roundRect === 'function') {
          context.roundRect(x, y, BAR_WIDTH, barHeight, BAR_WIDTH / 2)
        } else {
          context.rect(x, y, BAR_WIDTH, barHeight)
        }
        context.fill()
      }
      context.globalAlpha = 1
    }

    const sample = (count: number) => {
      if (!analyser) return null
      if (spectrum.length !== analyser.frequencyBinCount) {
        spectrum = new Uint8Array(analyser.frequencyBinCount)
      }
      analyser.getByteFrequencyData(spectrum)
      const maxBin = Math.min(spectrum.length - 1, 44)
      const levels = new Float32Array(count)
      for (let index = 0; index < count; index += 1) {
        const t = count > 1 ? index / (count - 1) : 0
        const position = Math.pow(t, 1.65) * maxBin
        const low = Math.floor(position)
        const high = Math.min(maxBin, low + 1)
        const fraction = position - low
        const raw = (spectrum[low] * (1 - fraction) + spectrum[high] * fraction) / 255
        levels[index] = Math.min(1, Math.pow(raw, 1.2))
      }
      return levels
    }

    const loop = () => {
      paint(sample(Math.max(6, Math.floor(width / BAR_STEP))))
      frame = requestAnimationFrame(loop)
    }

    resize()
    const observer = new ResizeObserver(() => {
      resize()
      if (!active || !analyser) paint(null)
    })
    observer.observe(canvas)

    if (active && analyser) {
      frame = requestAnimationFrame(loop)
    } else {
      paint(null)
    }

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [analyser, active])

  return <canvas ref={canvasRef} aria-hidden="true" className={cn('block h-full w-full', className)} />
})
