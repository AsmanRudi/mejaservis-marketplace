import { useEffect, useRef, useState } from 'react';

// Gambar diam tampil lebih dulu. Kucing 3D menyusul setelah halaman selesai dimuat.
export function CatTechnician() {
  const canvas = useRef(null);
  const [alive, setAlive] = useState(false);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) return;
    let stop;
    let left = false;
    const start = async () => {
      try {
        const { mountCat } = await import('./cat.js');
        if (left) return;
        stop = mountCat(canvas.current);
        setAlive(true);
      } catch {
        // Perangkat tanpa WebGL tetap melihat gambar diamnya.
      }
    };
    const timer = setTimeout(start, 1200);
    return () => {
      left = true;
      clearTimeout(timer);
      stop?.();
    };
  }, []);
  return (
    <div className={`cat ${alive ? 'cat-alive' : ''}`}>
      <img src="/kucing-teknisi.webp" alt="" width="360" height="432" />
      <canvas ref={canvas} />
    </div>
  );
}
