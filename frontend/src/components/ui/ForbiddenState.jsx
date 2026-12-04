import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import Button from './Button';

export default function ForbiddenState({
  title = 'Acceso restringido (403)',
  message = 'Tu rol actual dentro de la empresa no cuenta con permisos suficientes para esta sección.'
}) {
  return (
    <div
      className="sp-card"
      role="alert"
      style={{
        maxWidth: '520px',
        margin: '48px auto',
        padding: '28px',
        textAlign: 'center'
      }}
    >
      <div
        style={{
          width: '48px',
          height: '48px',
          borderRadius: '12px',
          backgroundColor: 'var(--sp-red-light)',
          color: '#991B1B',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '12px'
        }}
      >
        <ShieldAlert size={24} />
      </div>
      <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '8px' }}>{title}</h2>
      <p className="text-secondary" style={{ fontSize: '13.5px', lineHeight: 1.5, marginBottom: '18px' }}>
        {message}
      </p>
      <Link to="/dashboard">
        <Button variant="primary" icon={<ArrowLeft size={16} />}>
          Volver al Panel Principal
        </Button>
      </Link>
    </div>
  );
}
