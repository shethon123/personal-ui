import { PauseIcon, PlayIcon, Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

export type AudioPlayerProps = {
  /** URL of the audio to play. `null` shows the empty message. The file is not requested before the first press of play. */
  src: string | null
  /** Length in seconds, shown until the audio reports its own. */
  duration?: number
  /** Why this audio cannot be played, for example an unsupported format. Shown instead of the seek bar; play is disabled. */
  unavailable?: string
  /** Set to stop playback and release the audio, with this text as the reason, for example while the file is being saved. */
  suspended?: string
  /** Shown when `src` is `null`. */
  emptyMessage?: string
  /** Shown when the audio fails to load or play. */
  errorMessage?: string
  /** Accessible name of the group. */
  ariaLabel?: string
  /**
   * Called when playback starts or stops, however it stops: pause, the end, another `src`, `suspended`, an error, or
   * the player being removed. Only changes are reported, after the render.
   */
  onPlayingChange?: (playing: boolean) => void
  className?: string
}

/** Stop and free the audio: pause, drop the source and tell the element to let go of the stream. */
function unload(audio: HTMLAudioElement | null) {
  if (!audio) return
  audio.pause()
  audio.removeAttribute("src")
  audio.load()
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00"
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`
}

const first = (v: number | readonly number[]) => (Array.isArray(v) ? (v[0] ?? 0) : (v as number))

/**
 * Compact player for one audio source: play and pause, seek bar with elapsed and total time, volume and mute. One audio
 * element, so one source plays at a time. The source loads on the first press of play and is released when playback
 * stops for good: another `src`, no `src`, `suspended`, the end, or unmount.
 */
export function AudioPlayer({
  src,
  duration: knownDuration = 0,
  unavailable,
  suspended,
  emptyMessage = "Select a file to preview it",
  errorMessage = "This audio could not be played",
  ariaLabel = "Audio preview",
  onPlayingChange,
  className,
}: AudioPlayerProps) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(knownDuration)
  const [volume, setVolume] = useState(80)
  const [muted, setMuted] = useState(false)
  const [failed, setFailed] = useState(false)

  // Reported from effects, so every way of stopping is covered and a host is never updated while this component renders.
  const report = useRef(onPlayingChange)
  const reported = useRef(false)
  useEffect(() => {
    report.current = onPlayingChange
    if (reported.current === playing) return
    reported.current = playing
    onPlayingChange?.(playing)
  }, [playing, onPlayingChange])

  // Another source, none, or suspended: show a stopped player and release the audio.
  const key = `${src}|${suspended ?? ""}`
  const [seen, setSeen] = useState(key)
  if (seen !== key) {
    setSeen(key)
    setPlaying(false)
    setTime(0)
    setFailed(false)
    setDuration(knownDuration)
  }
  useEffect(() => {
    unload(ref.current)
  }, [key])
  useEffect(() => {
    // Held here because React has already cleared the ref when this cleanup runs.
    const audio = ref.current
    return () => {
      unload(audio)
      if (!reported.current) return
      reported.current = false
      report.current?.(false)
    }
  }, [])
  useEffect(() => {
    if (ref.current) ref.current.volume = muted ? 0 : volume / 100
  }, [volume, muted])

  const canPlay = !!src && !unavailable && !suspended
  const toggle = async () => {
    const audio = ref.current
    if (!audio || !src || !canPlay) return
    if (playing) {
      audio.pause()
      return
    }
    try {
      if (!audio.getAttribute("src")) audio.src = src
      setFailed(false)
      await audio.play()
    } catch {
      setFailed(true)
      setPlaying(false)
    }
  }

  const note = !src ? emptyMessage : unavailable ? unavailable : suspended ? suspended : failed ? errorMessage : null
  const VolumeIcon = muted || volume === 0 ? VolumeXIcon : volume < 50 ? Volume1Icon : Volume2Icon
  const max = Math.max(1, Math.round(duration))

  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)} role="group" aria-label={ariaLabel}>
      <audio
        ref={ref}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          unload(ref.current)
          setPlaying(false)
          setTime(0)
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onError={() => ref.current?.getAttribute("src") && (setFailed(true), setPlaying(false))}
      />
      <Button type="button" variant="outline" size="icon" aria-label={playing ? "Pause" : "Play"} disabled={!canPlay} onClick={() => void toggle()}>
        {playing ? <PauseIcon /> : <PlayIcon />}
      </Button>
      {note ? (
        <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={note}>
          {note}
        </p>
      ) : (
        <>
          <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{formatTime(time)}</span>
          <Slider
            aria-label="Seek"
            className="min-w-16 flex-1"
            min={0}
            max={max}
            step={1}
            value={[Math.min(Math.round(time), max)]}
            onValueChange={(v) => {
              const t = first(v)
              if (ref.current?.getAttribute("src")) ref.current.currentTime = t
              setTime(t)
            }}
          />
          <span className="w-9 shrink-0 text-xs text-muted-foreground tabular-nums">{formatTime(duration)}</span>
        </>
      )}
      <Button type="button" variant="ghost" size="icon" aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} onClick={() => setMuted((m) => !m)}>
        <VolumeIcon />
      </Button>
      <div className="hidden w-20 shrink-0 sm:block">
        <Slider
          aria-label="Volume"
          min={0}
          max={100}
          step={5}
          value={[muted ? 0 : volume]}
          onValueChange={(v) => {
            setMuted(false)
            setVolume(first(v))
          }}
        />
      </div>
    </div>
  )
}
