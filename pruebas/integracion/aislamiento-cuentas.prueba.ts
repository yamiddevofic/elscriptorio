import { describe, expect, it } from 'vitest';
import { crearDiccionario } from '../../src/conocimiento/diccionario.ts';
import type { Memoria } from '../../src/conocimiento/memoria.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { repositorioCuaderno } from '../../src/persistencia/cuaderno.ts';
import { repositorioCuentas } from '../../src/persistencia/cuentas.ts';
import { repositorioTerminos } from '../../src/persistencia/diccionario.ts';
import { repositorioInvestigaciones } from '../../src/persistencia/investigaciones.ts';
import { repositorioRecursos } from '../../src/persistencia/recursos.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { crearIdentidades } from '../../src/servidor/identidades.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import { buscadorSimple, FUENTE, NUMERALES, orientadorSimple } from '../ayudas.ts';

describe('API del cuaderno multiusuario', () => {
  it('exige sesión y entrega a cada cuenta solo sus propias notas', async () => {
    const base = abrirBase(':memory:');
    guardarCatecismo(base, FUENTE, NUMERALES);
    const catecismo = repositorioCatecismo(base);
    const ajustes = repositorioAjustes(base);
    const cuentas = repositorioCuentas(base);
    const identidades = crearIdentidades({ cuentas });
    const ana = await identidades.registrar('ana@example.test', 'Una clave larga 2026.');
    const bea = await identidades.registrar('bea@example.test', 'Otra clave larga 2026.');
    cuentas.verificarCorreo(ana.id, '2026-12-25T00:00:00.000Z');
    cuentas.verificarCorreo(bea.id, '2026-12-25T00:00:00.000Z');
    repositorioCuaderno(base, undefined, ana.id).crearApunte({
      numero: null,
      cita: null,
      inicio: null,
      texto: 'Nota privada de Ana.',
    });
    repositorioCuaderno(base, undefined, bea.id).crearApunte({
      numero: null,
      cita: null,
      inicio: null,
      texto: 'Nota privada de Bea.',
    });

    const buscador = buscadorSimple(catecismo);
    const memoriaVacia: Memoria = {
      actualizar: async () => {},
      parecidos: async () => [],
    };
    const app = crearAplicacion({
      secciones: repositorioSecciones(base),
      catecismo,
      buscador,
      orientador: orientadorSimple(catecismo),
      seccionesAfines: async () => [],
      destino: async () => ({
        local: false,
        publico: false,
        proveedor: '',
        modelo: null,
        conCuaderno: false,
      }),
      asistente: { async *preguntar() {} },
      modoLocal: false,
      cuaderno: (cuentaId) => ({
        cuaderno: repositorioCuaderno(base, undefined, cuentaId),
        investigaciones: repositorioInvestigaciones(base, cuentaId),
        recursos: repositorioRecursos(base, cuentaId),
        diccionario: crearDiccionario([], repositorioTerminos(base, cuentaId), catecismo.numeral),
        memoria: memoriaVacia,
        maximoEnImagenes: 10,
        ajustes,
        catecismo,
        buscador,
      }),
      identidades,
      registro: crearRegistro('error', () => {}),
      produccion: true,
    });

    const pedir = async (cookie?: string, consulta = '{ apuntes { texto } }') =>
      app.request('http://127.0.0.1:4310/cuaderno/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Sec-Fetch-Site': 'same-origin',
          ...(cookie && { Cookie: cookie }),
        },
        body: JSON.stringify({ query: consulta }),
      });
    expect((await pedir()).status).toBe(401);

    const iniciar = async (correo: string, clave: string) => {
      const respuesta = await app.request('http://127.0.0.1:4310/auth/sesion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' },
        body: JSON.stringify({ correo, clave }),
      });
      expect(respuesta.status).toBe(200);
      return respuesta.headers.get('Set-Cookie')?.split(';')[0];
    };
    const cookieAna = await iniciar('ana@example.test', 'Una clave larga 2026.');
    const cookieBea = await iniciar('bea@example.test', 'Otra clave larga 2026.');
    const resultadoAna = await (await pedir(cookieAna)).json();
    const resultadoBea = await (await pedir(cookieBea)).json();
    expect(resultadoAna.data.apuntes.map((a: { texto: string }) => a.texto)).toEqual([
      'Nota privada de Ana.',
    ]);
    expect(resultadoBea.data.apuntes.map((a: { texto: string }) => a.texto)).toEqual([
      'Nota privada de Bea.',
    ]);

    // Un recurso tampoco se ve, se cambia ni se enlaza desde otra cuenta.
    const deAna = repositorioInvestigaciones(base, ana.id).crear('¿Qué estudia Ana?');
    const crear = (investigacionId: number | null) =>
      `mutation { crearRecurso(datos: { tipo: "libro", titulo: "Libro", investigacionId: ${investigacionId} }) { id } }`;
    const recurso = (await (await pedir(cookieAna, crear(deAna.id))).json()).data.crearRecurso;
    expect((await (await pedir(cookieBea, crear(deAna.id))).json()).errors).toBeDefined();
    const ver = '{ recursos { id titulo } }';
    expect((await (await pedir(cookieBea, ver)).json()).data.recursos).toEqual([]);
    const cambiar = `mutation { cambiarRecurso(id: ${recurso.id}, datos: { tipo: "libro", titulo: "Ajeno" }) { id } }`;
    expect((await (await pedir(cookieBea, cambiar)).json()).errors).toBeDefined();
    await pedir(cookieBea, `mutation { borrarRecurso(id: ${recurso.id}) }`);
    expect((await (await pedir(cookieAna, ver)).json()).data.recursos).toEqual([
      { id: recurso.id, titulo: 'Libro' },
    ]);

    // Una imagen tampoco: ni verla, ni ponerla en un apunte ajeno, ni borrarla.
    const deAnaId = (await (await pedir(cookieAna, '{ apuntes { id } }')).json()).data.apuntes[0]
      .id;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64');
    const poner = `mutation { ponerImagen(apunteId: ${deAnaId}, datos: "${png}", ancho: 1, alto: 1, descripcion: "") { id } }`;
    expect((await (await pedir(cookieBea, poner)).json()).errors).toBeDefined();
    const imagen = (await (await pedir(cookieAna, poner)).json()).data.ponerImagen;
    const verImagen = async (cookie?: string) =>
      (
        await app.request(`http://127.0.0.1:4310/cuaderno/imagenes/${imagen.id}`, {
          headers: cookie ? { Cookie: cookie } : {},
        })
      ).status;
    await pedir(cookieBea, `mutation { borrarImagen(id: ${imagen.id}) }`);
    expect(await verImagen()).toBe(404);
    expect(await verImagen(cookieBea)).toBe(404);
    expect(await verImagen(cookieAna)).toBe(200);
    // Y cada cuenta tiene su propio límite de espacio.
    expect((await (await pedir(cookieAna, poner)).json()).errors[0].message).toMatch(/espacio/);
    base.close();
  });
});
