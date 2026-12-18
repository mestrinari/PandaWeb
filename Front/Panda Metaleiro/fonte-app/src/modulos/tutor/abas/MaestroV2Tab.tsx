import Afinador from "../../../componentes/maestro-v2/Afinador.tsx";
import Metronomo from "../../../componentes/maestro-v2/Metronomo.tsx";

export default function MaestroV2Tab() {
  return (
    <div className="tab-stack maestro-v2-tab">
      <Metronomo />
      <Afinador />
    </div>
  );
}
