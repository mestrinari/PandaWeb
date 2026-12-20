import { Staff } from "../../VoiceData/Staff"
import { MusicSystem } from "../MusicSystem"
import { StaffLine } from "../StaffLine"
import { AlignmentManager } from "./AlignmentManager"
import { VexFlowSlur } from "./VexFlowSlur"

export class VexFlowStaffLine extends StaffLine {
  constructor(parentSystem: MusicSystem, parentStaff: Staff) {
    super(parentSystem, parentStaff)
    this.alignmentManager = new AlignmentManager(this)
  }

  protected slursInVFStaffLine: VexFlowSlur[] = []
  protected alignmentManager: AlignmentManager

  public get SlursInVFStaffLine(): VexFlowSlur[] {
    return this.slursInVFStaffLine
  }
  public addVFSlurToVFStaffline(vfSlur: VexFlowSlur): void {
    this.slursInVFStaffLine.push(vfSlur)
  }

  public get AlignmentManager(): AlignmentManager {
    return this.alignmentManager
  }
}
