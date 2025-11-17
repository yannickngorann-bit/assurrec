import React, { useState } from 'react';
import Modal from '../components/Modal';

export default function TestModal() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Test Modal</h1>
      <button
        onClick={() => {
          console.log('[TEST] Ouverture modale, isOpen avant:', isOpen);
          setIsOpen(true);
          console.log('[TEST] Ouverture modale, isOpen après:', true);
        }}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Ouvrir Modal Test
      </button>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <h2 className="text-xl font-bold mb-4">Modal de Test</h2>
        <p className="mb-4">Si vous voyez ceci, le Modal fonctionne !</p>
        <button
          onClick={() => setIsOpen(false)}
          className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Fermer
        </button>
      </Modal>

      <div className="mt-4 p-4 bg-gray-100 rounded">
        <p>État actuel: isOpen = {isOpen ? 'true' : 'false'}</p>
      </div>
    </div>
  );
}
