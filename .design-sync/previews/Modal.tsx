import { useState } from 'react';
import { Button, Modal, Select } from 'storemanager';

export const EtikettenDrucken = () => {
  const [template, setTemplate] = useState('a4');
  return (
    <Modal open onClose={() => {}} title="Etiketten drucken">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <span style={{ fontWeight: 600, fontSize: 13.5 }}>Vorlage</span>
          <Select
            aria-label="Etiketten-Vorlage"
            value={template}
            onChange={setTemplate}
            options={[{ value: 'a4', label: 'A4-Bogen' }, { value: 'rolle', label: 'Etikettenrolle' }]}
          />
        </label>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-2)' }}>12 Etiketten werden erzeugt.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button variant="ghost">Abbrechen</Button>
          <Button>PDF erzeugen</Button>
        </div>
      </div>
    </Modal>
  );
};
