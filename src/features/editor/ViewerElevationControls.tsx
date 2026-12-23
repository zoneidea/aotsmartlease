import NumberField from "./NumberField";

export default function ViewerElevationControls({ label, value, onChange, resetLabel = "Default height" }: {
  label: string; value: number; onChange: (percent: number) => void; resetLabel?: string;
}) {
  return <div className="property-group"><h3>Viewer elevation</h3>
    <NumberField label={label} value={value} min={0} step={10} suffix="%" onChange={next => onChange(Math.min(300, next))}/>
    <input type="range" aria-label={`${label} slider`} min="0" max="300" step="10" value={Math.min(300, value)} onChange={event => onChange(Number(event.target.value))} style={{ width: "100%", accentColor: "#03a9f4" }}/>
    <small className="help-text">100% = standard height for all blocks and facilities; 0% = flat. Display only; the footprint stays fixed.</small>
    <div className="button-row"><button type="button" className="light-button" onClick={() => onChange(100)}>{resetLabel}</button><button type="button" className="light-button" onClick={() => onChange(0)}>Flat</button></div>
  </div>;
}
