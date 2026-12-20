import { KeyInstruction, RhythmInstruction, VoiceEntry } from "../VoiceData"

export interface IVoiceMeasureReadPlugin {
  measureReadCalculations(
    measureVoiceEntries: VoiceEntry[],
    activeKey: KeyInstruction,
    activeRhythm: RhythmInstruction,
  ): void
}
