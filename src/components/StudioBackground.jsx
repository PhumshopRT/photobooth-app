import React from 'react';

export default function StudioBackground({ config = {} }) {
  const bgColor1 = config.bgColor1 || '#09090b';
  const bgColor2 = config.bgColor2 || '#1a1208';
  const accentColor = config.accentColor || '#f59e0b';

  if (config.bgImage) {
    return (
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center scale-105"
          style={{ backgroundImage: `url(${config.bgImage})` }}
        />
        <div className="absolute inset-0 bg-zinc-950/75 backdrop-blur-sm" />
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{ background: `linear-gradient(155deg, ${bgColor1} 0%, ${bgColor2} 100%)` }}
    >
      <div
        className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full blur-3xl opacity-20"
        style={{ background: accentColor }}
      />
      <div
        className="absolute -bottom-40 -right-32 w-[560px] h-[560px] rounded-full blur-3xl opacity-15"
        style={{ background: accentColor }}
      />
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
}
