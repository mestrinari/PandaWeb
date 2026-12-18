import { useEffect, useRef } from 'react';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';

export function ScoreView({ url }) {
  const container = useRef(null);

  useEffect(() => {
    const osmd = new OpenSheetMusicDisplay(container.current);
    osmd
      .load(url)
      .then(() => osmd.render())
      .catch((error) => {
        // AbortError: url changed, or the component unmounted, before the file arrived
        if (error.name !== 'AbortError') console.error(error);
      });
    return () => osmd.destroy();
  }, [url]);

  return <div ref={container} />;
}