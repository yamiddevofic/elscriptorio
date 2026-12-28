// Se carga antes de pintar para que la página no parpadee con el tema equivocado.
try {
  const tema = localStorage.getItem('tema');
  if (tema === 'claro' || tema === 'oscuro') document.documentElement.dataset.tema = tema;
  if (localStorage.getItem('movimiento') === 'no')
    document.documentElement.dataset.movimiento = 'no';
} catch {}
