import { useMemo } from 'react';
import { buildPanels } from '../model/buildPanels';
import { exporters, runExport } from '../export/exporters';
import { useEditor } from '../store';
import { HOLE_LEGEND } from './holeColors';

function Num({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
      />
    </label>
  );
}

const parseHeights = (s: string): number[] =>
  s
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

export function Sidebar() {
  const { params, openAngle, showDoors, setParams, setSection, addSection, removeSection, setOpenAngle, setShowDoors } =
    useEditor();
  const panels = useMemo(() => buildPanels(params), [params]);

  return (
    <div className="sidebar">
      <section>
        <h2>Dimensions, mm</h2>
        <Num label="Width" value={params.width} min={200} max={3000} step={10} onChange={(v) => setParams({ width: v })} />
        <Num label="Height" value={params.height} min={200} max={2800} step={10} onChange={(v) => setParams({ height: v })} />
        <Num label="Depth" value={params.depth} min={150} max={800} step={10} onChange={(v) => setParams({ depth: v })} />
        <Num label="Panel thickness" value={params.panelThickness} min={10} max={40} onChange={(v) => setParams({ panelThickness: v })} />
        <Num label="Back thickness" value={params.backThickness} min={3} max={10} onChange={(v) => setParams({ backThickness: v })} />
      </section>

      <section>
        <h2>Sections (left → right)</h2>
        {params.sections.map((sec, i) => (
          <div className="section-card" key={i}>
            <div className="section-head">
              <strong>Section {i + 1}</strong>
              <button
                className="mini"
                disabled={params.sections.length <= 1}
                onClick={() => removeSection(i)}
                title="Remove section"
              >
                ✕
              </button>
            </div>
            <Num label="Width weight" value={sec.width} min={0.2} max={5} step={0.05} onChange={(v) => setSection(i, { width: v })} />
            <label className="field">
              <span>Shelves (mm)</span>
              <input
                type="text"
                value={sec.shelfHeights.join(', ')}
                placeholder="e.g. 600, 1550"
                onChange={(e) => setSection(i, { shelfHeights: parseHeights(e.target.value) })}
              />
            </label>
            <label className="field checkbox">
              <span>Hanging rail</span>
              <input type="checkbox" checked={sec.rail} onChange={(e) => setSection(i, { rail: e.target.checked })} />
            </label>
          </div>
        ))}
        <button className="add-section" onClick={addSection}>
          + Add section
        </button>
      </section>

      <section>
        <h2>Doors</h2>
        <label className="field checkbox">
          <span>One door per section</span>
          <input type="checkbox" checked={params.doors} onChange={(e) => setParams({ doors: e.target.checked })} />
        </label>
        <Num label="Gap" value={params.doorGap} min={0} max={10} onChange={(v) => setParams({ doorGap: v })} />
        <label className="field">
          <span>Open {openAngle}°</span>
          <input
            type="range"
            min={0}
            max={110}
            step={5}
            value={openAngle}
            disabled={!params.doors}
            onChange={(e) => setOpenAngle(e.target.valueAsNumber)}
          />
        </label>
        <label className="field checkbox">
          <span>Show doors (view)</span>
          <input type="checkbox" checked={showDoors} onChange={(e) => setShowDoors(e.target.checked)} />
        </label>
      </section>

      <section>
        <h2>Joinery</h2>
        <div className="field radios" role="radiogroup" aria-label="Carcass connector">
          <span>Carcass</span>
          <span>
            {(['minifix', 'confirmat'] as const).map((c) => (
              <label key={c}>
                <input
                  type="radio"
                  name="boxConnector"
                  checked={params.boxConnector === c}
                  onChange={() => setParams({ boxConnector: c })}
                />
                {c}
              </label>
            ))}
          </span>
        </div>
        <div className="field radios" role="radiogroup" aria-label="Shelf connector">
          <span>Shelves</span>
          <span>
            {(['minifix', 'pins'] as const).map((c) => (
              <label key={c}>
                <input
                  type="radio"
                  name="shelfConnector"
                  checked={params.shelfConnector === c}
                  onChange={() => setParams({ shelfConnector: c })}
                />
                {c}
              </label>
            ))}
          </span>
        </div>
        <p className="hint">Minifix = hidden Ø15/Ø8, tightened from inside (assemble in a tight niche, no side access). Carcass minifix covers sides/top/bottom/dividers; shelf minifix = fixed shelves, “pins” = adjustable.</p>
      </section>

      <section>
        <h2>Drilling legend</h2>
        <ul className="legend">
          {HOLE_LEGEND.map((row) => (
            <li key={row.label}>
              <span className="swatch" style={{ background: row.color }} />
              {row.label}
            </li>
          ))}
        </ul>
        <p className="hint">Holes render on top, so hidden ones (shelf pins, back side) stay visible. Uncheck “Show doors” to inspect the carcass.</p>
      </section>

      <section>
        <h2>ViyarPro material</h2>
        <label className="field">
          <span>Board article</span>
          <input
            type="text"
            value={params.materialArticle}
            placeholder="e.g. 202847"
            onChange={(e) => setParams({ materialArticle: e.target.value.trim() })}
          />
        </label>
        <label className="field">
          <span>Back article</span>
          <input
            type="text"
            value={params.backMaterialArticle}
            placeholder="ХДФ article"
            onChange={(e) => setParams({ backMaterialArticle: e.target.value.trim() })}
          />
        </label>
        <label className="field checkbox">
          <span>Generate drilling</span>
          <input type="checkbox" checked={params.drilling} onChange={(e) => setParams({ drilling: e.target.checked })} />
        </label>
        <p className="hint">Use a real ViyarPro catalog article, or the import mis-files the project.</p>
      </section>

      <section>
        <h2>Export</h2>
        <div className="export-buttons">
          {exporters.map((ex) => (
            <button key={ex.id} onClick={() => runExport(ex, panels, params)}>
              {ex.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
