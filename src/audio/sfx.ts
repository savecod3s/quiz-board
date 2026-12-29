let context: AudioContext | undefined
let master: GainNode | undefined
let muted = false

export function setMuted(value: boolean) {
  muted = value
  if (master && context) master.gain.setTargetAtTime(value ? 0 : 0.5, context.currentTime, 0.02)
}

function output() {
  if (!context || !master) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = 0.5
    master.connect(context.destination)
  }
  if (context.state === 'suspended') void context.resume()
  return { context, master }
}

interface Note {
  freq: number
  to?: number
  at?: number
  length?: number
  type?: OscillatorType
  gain?: number
}

function play(notes: Note[]) {
  if (muted) return
  const { context, master } = output()
  for (const { freq, to, at = 0, length = 0.15, type = 'triangle', gain = 0.3 } of notes) {
    const start = context.currentTime + at
    const osc = context.createOscillator()
    const envelope = context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + length)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.012)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
    osc.connect(envelope).connect(master)
    osc.start(start)
    osc.stop(start + length + 0.02)
  }
}

const run = (freqs: number[], step: number, rest: Partial<Note> = {}): Note[] =>
  freqs.map((freq, i) => ({ freq, at: i * step, ...rest }))

export const sfx = {
  /** Tiles landing on the board, one pop per column step. */
  intro: (steps: number) =>
    play(Array.from({ length: steps }, (_, i) => ({ freq: 260 + i * 38, to: 420 + i * 38, at: i * 0.07, length: 0.09, gain: 0.16 }))),
  open: () => play([{ freq: 220, to: 880, length: 0.3 }, { freq: 1175, at: 0.26, length: 0.25, gain: 0.18 }]),
  close: () => play([{ freq: 620, to: 240, length: 0.2, gain: 0.2 }]),
  reveal: () => play(run([523, 659, 784], 0.08, { length: 0.28, gain: 0.2 })),
  correct: () => play([...run([523, 659, 784, 1047], 0.09, { length: 0.22 }), { freq: 1319, at: 0.36, length: 0.5, gain: 0.22 }]),
  wrong: () => play([
    { freq: 196, to: 150, length: 0.28, type: 'sawtooth', gain: 0.16 },
    { freq: 147, to: 98, at: 0.26, length: 0.45, type: 'sawtooth', gain: 0.16 },
  ]),
  tick: () => play([{ freq: 1050, length: 0.06, type: 'square', gain: 0.07 }]),
  timeUp: () => play(run([440, 440, 330], 0.2, { length: 0.3, type: 'square', gain: 0.12 })),
  dailyDouble: () => play([
    { freq: 180, to: 1400, length: 0.7, type: 'sawtooth', gain: 0.1 },
    ...run([784, 988, 1175, 1568], 0.1, { length: 0.35 }).map((n) => ({ ...n, at: n.at! + 0.6 })),
  ]),
  fanfare: () => play([
    ...run([392, 523, 659, 784], 0.14, { length: 0.3 }),
    ...[523, 659, 784, 1047].map((freq) => ({ freq, at: 0.62, length: 1.3, gain: 0.16 })),
  ]),
}
