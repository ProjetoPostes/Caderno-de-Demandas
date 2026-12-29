export const BUCKET_AVATARS = "avatars";
export const TAMANHO_MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const TIPOS_AVATAR_ACEITOS = ["image/jpeg", "image/png", "image/webp"] as const;
export const ACCEPT_AVATAR_INPUT = TIPOS_AVATAR_ACEITOS.join(",");

const EXTENSAO_POR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function validarArquivoAvatar(arquivo: { type: string; size: number }): string | null {
  if (!EXTENSAO_POR_MIME[arquivo.type]) {
    return "Formato inválido. Envie uma imagem JPG, PNG ou WebP.";
  }
  if (arquivo.size <= 0) {
    return "O arquivo selecionado está vazio.";
  }
  if (arquivo.size > TAMANHO_MAX_AVATAR_BYTES) {
    return "A imagem deve ter no máximo 5 MB.";
  }
  return null;
}

export function caminhoAvatarUsuario(userId: string, mimeType: string, timestamp = Date.now()): string {
  const ext = EXTENSAO_POR_MIME[mimeType];
  if (!ext) {
    throw new Error("Formato inválido. Envie uma imagem JPG, PNG ou WebP.");
  }
  return `${userId}/avatar-${timestamp}.${ext}`;
}

export function isUrlExternaAvatar(valor: string | null | undefined): boolean {
  if (!valor) return false;
  return /^(https?:|data:|blob:)/i.test(valor.trim());
}

export function extrairCaminhoAvatar(avatarRef: string | null | undefined): string | null {
  const limpo = avatarRef?.trim();
  if (!limpo || isUrlExternaAvatar(limpo)) return null;
  return limpo;
}