import { createRoot } from 'react-dom/client';
import '../styles.css';
import ExerciseFigure from '../ui/ExerciseFigure';
import { FIGURES } from '../ui/exerciseFigures';

/* Ontwikkelpagina: alle figuren in start- en eindhouding naast elkaar. */
createRoot(document.getElementById('g')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, padding: 10 }}>
    {Object.keys(FIGURES).map((id) => (
      <div key={id} style={{ background: '#fff', borderRadius: 10, padding: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 700 }}>{id}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          <ExerciseFigure id={id} frame={0} /><ExerciseFigure id={id} frame={1} />
        </div>
      </div>
    ))}
  </div>,
);
