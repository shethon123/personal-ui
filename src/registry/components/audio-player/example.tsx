import { AudioPlayer } from "@/registry/components/audio-player/audio-player"

/** Preview of the selected recording. The URL comes from the app; nothing is requested until play is pressed. */
export function Example() {
  return <AudioPlayer src="/audio/sample.mp3" duration={184} ariaLabel="Preview of Sample track" />
}
