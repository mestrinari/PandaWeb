import { FontStyles } from "../../../Common/Enums/FontStyles"
import { TextAlignmentEnum } from "../../../Common/Enums/TextAlignment"
import { Label } from "../../Label"
import { ContinuousDynamicExpression } from "../../VoiceData/Expressions/ContinuousExpressions/ContinuousDynamicExpression"
import { SourceMeasure } from "../../VoiceData/SourceMeasure"
import { GraphicalContinuousDynamicExpression } from "../GraphicalContinuousDynamicExpression"
import { GraphicalLabel } from "../GraphicalLabel"
import { StaffLine } from "../StaffLine"

/**
 * This class extends the GraphicalContinuousDynamicExpression and creates all necessary methods for drawing
 */
export class VexFlowContinuousDynamicExpression extends GraphicalContinuousDynamicExpression {
  constructor(
    continuousDynamic: ContinuousDynamicExpression,
    staffLine: StaffLine,
    measure: SourceMeasure,
    textHeight?: number,
  ) {
    super(continuousDynamic, staffLine, measure)
    if (this.IsVerbal) {
      const sourceLabel: Label = new Label(continuousDynamic.Label)
      sourceLabel.language = continuousDynamic.language
      this.label = new GraphicalLabel(
        sourceLabel,
        textHeight ? textHeight : this.rules.ContinuousDynamicTextHeight,
        TextAlignmentEnum.LeftCenter,
        this.rules,
        this.PositionAndShape,
      )
      this.label.SVGClass = "osmd-dynamic" // cresc., dim. (the lines of a wedge get "osmd-wedge" from the drawer)

      this.label.Label.fontStyle = FontStyles.Italic
      this.label.setLabelPositionAndShapeBorders()
      this.PositionAndShape.calculateBoundingBox()

      if (continuousDynamic.ColorXML && this.rules.ExpressionsUseXMLColor) {
        this.label.ColorXML = continuousDynamic.ColorXML
      }
    }
  }
}
