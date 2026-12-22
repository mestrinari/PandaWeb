import { Pedal } from "../VoiceData/Expressions/ContinuousExpressions/Pedal"
import { BoundingBox } from "./BoundingBox"
import { GraphicalObject } from "./GraphicalObject"
import { MusicSymbol } from "./MusicSymbol"

/**
 * The graphical counterpart of an [[Pedal]]
 */
export class GraphicalPedal extends GraphicalObject {
  constructor(pedal: Pedal, parent: BoundingBox) {
    super()
    this.getPedal = pedal
    this.setSymbol()
    this.PositionAndShape = new BoundingBox(this, parent)
  }

  public getPedal: Pedal
  public pedalSymbol: MusicSymbol

  private setSymbol(): void {
    if (!this.getPedal.IsLine && this.getPedal.IsSign) {
      this.pedalSymbol = MusicSymbol.PEDAL_SYMBOL
    } else if (this.getPedal.IsLine && this.getPedal.IsSign) {
      this.pedalSymbol = MusicSymbol.PEDAL_MIXED
    } else {
      //Bracket is default
      this.pedalSymbol = MusicSymbol.PEDAL_BRACKET
    }
  }
}
