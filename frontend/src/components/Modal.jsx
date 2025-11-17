import React from 'react';
import ReactDOM from 'react-dom';

export default function Modal({ isOpen, onClose, children }) {
  console.log('[MODAL] Render avec isOpen=', isOpen);
  
  if (!isOpen) {
    console.log('[MODAL] isOpen=false, return null');
    return null;
  }
  
  console.log('[MODAL] isOpen=true, affichage du portal dans document.body');

  return ReactDOM.createPortal(
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999]"
      onClick={onClose}
      style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <div 
        className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 z-[10000]"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
