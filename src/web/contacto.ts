/** Datos públicos para escribir a quien mantiene El Scriptorio, autorizados por el responsable. */
export const CORREO = 'yamiddev@gmail.com';
export const WHATSAPP = { visible: '+57 312 467 3850', numero: '573124673850' };

/** Quien desarrolla la aplicación. */
export const AUTOR = { nombre: 'Yamid Dev', url: 'https://www.yamid.dev' };

/** Una forma de escribir a quien mantiene El Scriptorio. */
export interface Canal {
  nombre: string;
  valor: string;
  url: string;
}

export const CANALES: Canal[] = [
  { nombre: 'Correo', valor: CORREO, url: `mailto:${CORREO}` },
  { nombre: 'WhatsApp', valor: WHATSAPP.visible, url: `https://wa.me/${WHATSAPP.numero}` },
];
