import { Client, cacheExchange, fetchExchange } from 'urql';

export const cliente = new Client({
  url: '/graphql',
  exchanges: [cacheExchange, fetchExchange],
  // La pregunta viaja en el cuerpo, nunca en la dirección (ADR-002).
  preferGetMethod: false,
  fetchSubscriptions: true,
});
