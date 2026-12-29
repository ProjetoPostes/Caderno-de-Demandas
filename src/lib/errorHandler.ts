/**
 * Mapeamento de erros do banco de dados para mensagens amigáveis ao usuário
 * Evita exposição de detalhes técnicos que poderiam ajudar atacantes
 */

export interface DetailedError {
  userMessage: string;
  technicalDetails?: string;
  code?: string;
}

/**
 * Classifica um erro do banco em uma mensagem segura para o usuário.
 * A mensagem crua do banco nunca é devolvida: ela pode revelar nomes de
 * funções, tabelas, colunas e o estado do schema.
 */
export function classificarErroBanco(error: unknown): DetailedError {
  const errorObj = error as { message?: string; code?: string; details?: string; hint?: string };
  const message = errorObj?.message?.toLowerCase() || '';
  const code = errorObj?.code || '';

  let result: DetailedError = {
    userMessage: 'Erro ao processar solicitação. Tente novamente.',
  };

  // Erros de RLS (Row Level Security)
  if (message.includes('row-level security') || message.includes('rls') || code === '42501') {
    result = {
      userMessage: 'Você não tem permissão para realizar esta operação.',
      code: 'RLS_VIOLATION',
      technicalDetails: 'Política RLS bloqueou a operação. Verifique as permissões do usuário.',
    };
  }
  // Erros de permissão
  else if (message.includes('permission denied') || code === '42501') {
    result = {
      userMessage: 'Acesso negado. Verifique suas permissões.',
      code: 'PERMISSION_DENIED',
      technicalDetails: 'Permissão negada para este usuário.',
    };
  }
  // Erros de duplicação
  else if (message.includes('duplicate key') || message.includes('already exists') || code === '23505') {
    result = {
      userMessage: 'Este registro já existe no sistema.',
      code: 'DUPLICATE_KEY',
      technicalDetails: 'Violação de chave única.',
    };
  }
  // Erros de chave estrangeira
  else if (message.includes('foreign key') || message.includes('violates foreign key') || code === '23503') {
    result = {
      userMessage: 'Não é possível completar. Existem registros relacionados.',
      code: 'FOREIGN_KEY_VIOLATION',
      technicalDetails: 'Referência inválida.',
    };
  }
  // Erros de constraint
  else if (message.includes('violates check constraint') || code === '23514') {
    result = {
      userMessage: 'Dados inválidos. Verifique os valores informados.',
      code: 'CHECK_VIOLATION',
      technicalDetails: 'Constraint violada.',
    };
  }
  // Erros de not null
  else if (message.includes('not-null constraint') || message.includes('null value') || code === '23502') {
    result = {
      userMessage: 'Campos obrigatórios não preenchidos.',
      code: 'NOT_NULL_VIOLATION',
      technicalDetails: 'Campo obrigatório vazio.',
    };
  }
  // Erros de tipo de dados
  else if (message.includes('invalid input syntax') || code === '22P02') {
    result = {
      userMessage: 'Formato de dados inválido. Verifique os campos preenchidos.',
      code: 'INVALID_INPUT',
      technicalDetails: 'Tipo de dado inválido.',
    };
  }
  // Função ausente no banco: nunca expor o nome da função nem o schema cache
  else if (
    code === 'PGRST202' ||
    code === '42883' ||
    message.includes('could not find the function') ||
    message.includes('is not present in the schema cache') ||
    message.includes('schema cache')
  ) {
    result = {
      userMessage: 'Esta opção ainda não está disponível no sistema. Avise o administrador.',
      code: 'FUNCTION_MISSING',
    };
  }
  // Erros de conexão
  else if (message.includes('network') || message.includes('connection') || message.includes('fetch')) {
    result = {
      userMessage: 'Erro de conexão. Verifique sua internet e tente novamente.',
      code: 'NETWORK_ERROR',
      technicalDetails: 'Falha na conexão com o servidor.',
    };
  }
  // Erros de timeout
  else if (message.includes('timeout') || code === '57014') {
    result = {
      userMessage: 'Operação demorou muito. Tente novamente.',
      code: 'TIMEOUT',
      technicalDetails: 'A consulta excedeu o tempo limite.',
    };
  }
  // Erros de autenticação
  else if (message.includes('jwt') || message.includes('token') || message.includes('unauthorized') || code === 'PGRST301') {
    result = {
      userMessage: 'Sessão expirada. Faça login novamente.',
      code: 'AUTH_ERROR',
      technicalDetails: 'Token de autenticação inválido ou expirado.',
    };
  }
  // Erros de limite de taxa
  else if (message.includes('rate limit') || message.includes('too many requests') || code === '429') {
    result = {
      userMessage: 'Muitas requisições. Aguarde um momento e tente novamente.',
      code: 'RATE_LIMIT',
      technicalDetails: 'Limite de requisições excedido.',
    };
  }
  // Erro genérico
  else {
    console.error('Database error:', error);
  }

  return result;
}

/**
 * Retorna apenas a mensagem segura, sem nenhum detalhe técnico do banco.
 */
export function mapDatabaseError(error: unknown, includeDetails = false): string {
  const result = classificarErroBanco(error);

  // Retorna mensagem simples ou com detalhes técnicos
  if (includeDetails && result.technicalDetails) {
    return `${result.userMessage} [${result.code}] ${result.technicalDetails}`;
  }

  return result.userMessage;
}

/**
 * Mapeia erros com mais detalhes para administradores
 */
export function mapDatabaseErrorDetailed(error: unknown): string {
  return mapDatabaseError(error, true);
}

/**
 * Valida CPF brasileiro
 */
export function isValidCPF(cpf: string): boolean {
  // Remove caracteres não numéricos
  const cleanCPF = cpf.replace(/\D/g, '');
  
  // Verifica se tem 11 dígitos
  if (cleanCPF.length !== 11) return false;
  
  // Verifica se todos os dígitos são iguais
  if (/^(\d)\1+$/.test(cleanCPF)) return false;
  
  // Valida primeiro dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF[9])) return false;
  
  // Valida segundo dígito verificador
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF[10])) return false;
  
  return true;
}

/**
 * Valida email
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Valida telefone brasileiro
 */
export function isValidPhone(phone: string): boolean {
  const cleanPhone = phone.replace(/\D/g, '');
  return cleanPhone.length >= 10 && cleanPhone.length <= 11;
}
