const TRAZOS = {
  subrayar: 'M4 20h16M14.6 4.6l4.8 4.8-7.2 7.2H7.4v-4.8z',
  comentar: 'M4.5 5h15v11h-8l-4 3.6V16h-3z',
  compartir: 'M12 15V4M8 7.6 12 3.8l4 3.8M6 11.5H5V20h14v-8.5h-1',
  preguntar:
    'M9.3 9.3a2.8 2.8 0 1 1 4 2.550c-.9.45-1.3 1-1.3 1.950M12 17v.1M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z',
  quitar: 'M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5',
  imagen: 'M4.5 5h15v14h-15zM5 16.5l4.200-4.500 3.300 3.300 2.200-2.200 4.300 4.200M15.500 9v.1',
  anterior: 'M14.5 5.5 8 12l6.5 6.5',
  siguiente: 'M9.5 5.5 16 12l-6.5 6.5',
  fuera: 'M8 16 17 7M9.5 7H17v7.5',
};

export const Icono = ({ nombre }: { nombre: keyof typeof TRAZOS }) => (
  <svg className="icono" viewBox="0 0 24 24" aria-hidden="true">
    <path d={TRAZOS[nombre]} />
  </svg>
);
