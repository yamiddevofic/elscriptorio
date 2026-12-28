import { MODELOS } from './claude.ts';

/** Un servicio de IA en la nube. Todos menos Anthropic comparten el protocolo de OpenAI. */
export interface Proveedor {
  id: string;
  nombre: string;
  /** Vacía en Anthropic (la conoce su SDK) y en «otro» (la escribe la persona). */
  url: string;
  variable: string;
  paginaClaves: string | null;
  /** Lista cerrada, si solo se admiten ciertos modelos. */
  modelos?: readonly string[];
  /** Ruta que exige una clave válida, cuando la lista de modelos es pública. */
  rutaClave?: string;
}

export const PROVEEDORES: readonly Proveedor[] = [
  {
    id: 'anthropic',
    nombre: 'Anthropic (Claude)',
    url: '',
    variable: 'ANTHROPIC_API_KEY',
    paginaClaves: 'https://platform.claude.com/settings/keys',
    modelos: MODELOS,
  },
  {
    id: 'openai',
    nombre: 'OpenAI',
    url: 'https://api.openai.com/v1',
    variable: 'OPENAI_API_KEY',
    paginaClaves: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'google',
    nombre: 'Google Gemini',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai',
    variable: 'GEMINI_API_KEY',
    paginaClaves: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'mistral',
    nombre: 'Mistral',
    url: 'https://api.mistral.ai/v1',
    variable: 'MISTRAL_API_KEY',
    paginaClaves: 'https://console.mistral.ai/api-keys',
  },
  {
    id: 'deepseek',
    nombre: 'DeepSeek',
    url: 'https://api.deepseek.com/v1',
    variable: 'DEEPSEEK_API_KEY',
    paginaClaves: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'xai',
    nombre: 'xAI (Grok)',
    url: 'https://api.x.ai/v1',
    variable: 'XAI_API_KEY',
    paginaClaves: 'https://console.x.ai',
  },
  {
    id: 'groq',
    nombre: 'Groq',
    url: 'https://api.groq.com/openai/v1',
    variable: 'GROQ_API_KEY',
    paginaClaves: 'https://console.groq.com/keys',
  },
  {
    id: 'cohere',
    nombre: 'Cohere',
    url: 'https://api.cohere.ai/compatibility/v1',
    variable: 'COHERE_API_KEY',
    paginaClaves: 'https://dashboard.cohere.com/api-keys',
  },
  {
    id: 'moonshot',
    nombre: 'Moonshot (Kimi)',
    url: 'https://api.moonshot.ai/v1',
    variable: 'MOONSHOT_API_KEY',
    paginaClaves: 'https://platform.moonshot.ai',
  },
  {
    id: 'alibaba',
    nombre: 'Alibaba (Qwen)',
    url: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    variable: 'DASHSCOPE_API_KEY',
    paginaClaves: 'https://modelstudio.console.alibabacloud.com',
  },
  {
    id: 'together',
    nombre: 'Together AI',
    url: 'https://api.together.xyz/v1',
    variable: 'TOGETHER_API_KEY',
    paginaClaves: 'https://api.together.ai/settings/api-keys',
  },
  {
    id: 'fireworks',
    nombre: 'Fireworks',
    url: 'https://api.fireworks.ai/inference/v1',
    variable: 'FIREWORKS_API_KEY',
    paginaClaves: 'https://fireworks.ai/account/api-keys',
  },
  {
    id: 'cerebras',
    nombre: 'Cerebras',
    url: 'https://api.cerebras.ai/v1',
    variable: 'CEREBRAS_API_KEY',
    paginaClaves: 'https://cloud.cerebras.ai',
  },
  {
    id: 'openrouter',
    nombre: 'OpenRouter (muchos modelos)',
    url: 'https://openrouter.ai/api/v1',
    variable: 'OPENROUTER_API_KEY',
    paginaClaves: 'https://openrouter.ai/keys',
    rutaClave: '/key',
  },
  {
    id: 'otro',
    nombre: 'Otro compatible con OpenAI',
    url: '',
    variable: 'IA_API_KEY',
    paginaClaves: null,
  },
];

export const proveedorDe = (id: string): Proveedor | undefined =>
  PROVEEDORES.find((p) => p.id === id);

/** Sin espacios ni acentos: casi siempre delatan una clave mal copiada. */
export const esClave = (texto: string): boolean => /^[\x21-\x7e]{8,500}$/.test(texto);

export const esNombreDeModelo = (texto: string): boolean => /^[\w./:@-]{1,120}$/.test(texto);
