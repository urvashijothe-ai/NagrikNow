import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Link } from 'react-router-dom';
import { Download, QrCode, ShieldCheck } from 'lucide-react';

export function QRCodeCard({ facility }) {
  const [dataUrl, setDataUrl] = useState('');
  const verifyUrl = `${window.location.origin}/verify/${facility.qrCode}`;

  useEffect(() => {
    QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#13201a', light: '#ffffff' },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [verifyUrl]);

  return (
    <div className="card stack-md" style={{ alignItems: 'center', textAlign: 'center' }}>
      <div className="row" style={{ gap: '0.4rem', fontWeight: 700 }}>
        <QrCode size={18} color="var(--brand)" />
        Facility Verification QR
      </div>
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR code for ${facility.name}`}
          style={{ width: 196, height: 196, borderRadius: 12, border: '1px solid var(--border)', padding: 6, background: '#fff' }}
        />
      ) : (
        <div style={{ width: 196, height: 196, display: 'grid', placeItems: 'center', background: 'var(--bg-subtle)', borderRadius: 12 }}>
          Generating QR...
        </div>
      )}
      <div>
        <div className="mono" style={{ fontWeight: 700, color: 'var(--brand)', fontSize: '0.95rem' }}>
          {facility.qrCode}
        </div>
        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
          Demo QR code for local verification testing
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Link to={`/verify/${facility.qrCode}`} className="btn btn-primary btn-sm">
          <ShieldCheck size={14} /> Verify Now
        </Link>
        {dataUrl && (
          <a
            href={dataUrl}
            download={`${facility.qrCode}.png`}
            className="btn btn-secondary btn-sm"
          >
            <Download size={14} /> PNG
          </a>
        )}
      </div>
    </div>
  );
}
