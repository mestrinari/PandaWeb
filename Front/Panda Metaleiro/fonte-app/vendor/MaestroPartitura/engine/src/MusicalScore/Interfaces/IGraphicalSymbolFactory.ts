import { Fraction } from "../../Common/DataObjects/Fraction"
import { Pitch } from "../../Common/DataObjects/Pitch"
import { EngravingRules } from "../Graphical/EngravingRules"
import { GraphicalMeasure } from "../Graphical/GraphicalMeasure"
import { GraphicalNote } from "../Graphical/GraphicalNote"
import { GraphicalStaffEntry } from "../Graphical/GraphicalStaffEntry"
import { GraphicalVoiceEntry } from "../Graphical/GraphicalVoiceEntry"
import { MusicSystem } from "../Graphical/MusicSystem"
import { StaffLine } from "../Graphical/StaffLine"
import { OctaveEnum } from "../VoiceData/Expressions/ContinuousExpressions/OctaveShift"
import { ClefInstruction } from "../VoiceData/Instructions/ClefInstruction"
import { KeyInstruction } from "../VoiceData/Instructions/KeyInstruction"
import { TechnicalInstruction } from "../VoiceData/Instructions/TechnicalInstruction"
import { Note } from "../VoiceData/Note"
import { SourceMeasure } from "../VoiceData/SourceMeasure"
import { SourceStaffEntry } from "../VoiceData/SourceStaffEntry"
import { Staff } from "../VoiceData/Staff"
import { VoiceEntry } from "../VoiceData/VoiceEntry"

export interface IGraphicalSymbolFactory {
  createMusicSystem(systemIndex: number, rules: EngravingRules): MusicSystem

  createStaffLine(parentSystem: MusicSystem, parentStaff: Staff): StaffLine

  createGraphicalMeasure(sourceMeasure: SourceMeasure, staff: Staff): GraphicalMeasure

  createMultiRestMeasure(sourceMeasure: SourceMeasure, staff: Staff): GraphicalMeasure

  createTabStaffMeasure(sourceMeasure: SourceMeasure, staff: Staff): GraphicalMeasure

  createExtraGraphicalMeasure(staffLine: StaffLine): GraphicalMeasure

  createStaffEntry(
    sourceStaffEntry: SourceStaffEntry,
    measure: GraphicalMeasure,
  ): GraphicalStaffEntry

  createVoiceEntry(
    parentVoiceEntry: VoiceEntry,
    parentStaffEntry: GraphicalStaffEntry,
  ): GraphicalVoiceEntry

  createNote(
    note: Note,
    graphicalVoiceEntry: GraphicalVoiceEntry,
    activeClef: ClefInstruction,
    octaveShift: OctaveEnum,
    rules: EngravingRules,
    graphicalNoteLength?: Fraction,
  ): GraphicalNote

  createGraceNote(
    note: Note,
    graphicalVoiceEntry: GraphicalVoiceEntry,
    activeClef: ClefInstruction,
    rules: EngravingRules,
    octaveShift?: OctaveEnum,
  ): GraphicalNote

  addGraphicalAccidental(graphicalNote: GraphicalNote, pitch: Pitch): void

  addFermataAtTiedEndNote(tiedNote: Note, graphicalStaffEntry: GraphicalStaffEntry): void

  createGraphicalTechnicalInstruction(
    technicalInstruction: TechnicalInstruction,
    graphicalStaffEntry: GraphicalStaffEntry,
  ): void

  createInStaffClef(
    graphicalStaffEntry: GraphicalStaffEntry,
    clefInstruction: ClefInstruction,
  ): void

  createInStaffKey(
    graphicalStaffEntry: GraphicalStaffEntry,
    key: KeyInstruction,
    previousKey: KeyInstruction,
    clef: ClefInstruction,
  ): void

  createChordSymbols(
    sourceStaffEntry: SourceStaffEntry,
    graphicalStaffEntry: GraphicalStaffEntry,
    keyInstruction: KeyInstruction,
    transposeHalftones: number,
  ): void
}
