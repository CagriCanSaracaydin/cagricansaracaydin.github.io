import { useMemo } from 'react';
import { useOptionalTheme } from '../contexts/ThemeContext';
import { COLS, REFLECTION_OPACITY, ROWS, renderProjectArt } from './projectScenes';

// Layers are static, so draw order is a stable key.
const Paths = ({ ops }) => ops.map((op, i) => (
  <path key={i} d={op.d} fill={op.fill} opacity={op.alpha < 1 ? op.alpha : undefined} />
));

/** Pixel-art project cover drawn as inline SVG, following the light/dark theme like the skyline. */
const ProjectArt = ({ scene, title, className = 'projects__art' }) => {
  const theme = useOptionalTheme();
  const isDark = theme
    ? theme.isDark
    : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const art = useMemo(() => renderProjectArt(scene, isDark), [scene, isDark]);
  if (!art) return null;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${COLS} ${ROWS}`}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      role="img"
      aria-label={title}
    >
      <Paths ops={art.sky} />
      <Paths ops={art.back} />
      <Paths ops={art.land} />
      <Paths ops={art.water} />
      <g
        transform={`matrix(1 0 0 -1 0 ${art.waterLine * 2})`}
        opacity={REFLECTION_OPACITY[isDark ? 'dark' : 'light']}
        aria-hidden="true"
      >
        <Paths ops={art.back} />
        <Paths ops={art.land} />
      </g>
      <Paths ops={art.glints} />
      <Paths ops={art.front} />
    </svg>
  );
};

export default ProjectArt;
