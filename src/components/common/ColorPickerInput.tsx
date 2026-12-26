export function ColorPickerInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="swatch" style={{ backgroundColor: value }}>
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
