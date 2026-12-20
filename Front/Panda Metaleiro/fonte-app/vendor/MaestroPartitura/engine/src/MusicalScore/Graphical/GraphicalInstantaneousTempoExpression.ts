import { AbstractTempoExpression } from "../VoiceData/Expressions/AbstractTempoExpression"
import { AbstractGraphicalExpression } from "./AbstractGraphicalExpression"
import { GraphicalLabel } from "./GraphicalLabel"
import { StaffLine } from "./StaffLine"

export class GraphicalInstantaneousTempoExpression extends AbstractGraphicalExpression {
  constructor(tempoExpresssion: AbstractTempoExpression, label: GraphicalLabel) {
    super(
      label.PositionAndShape.Parent.DataObject as StaffLine,
      tempoExpresssion,
      tempoExpresssion.parentMeasure,
    )
    this.label = label
  }

  public get GraphicalLabel(): GraphicalLabel {
    return this.label
  }

  public updateSkyBottomLine(): void {
    // Not implemented
  }
}
