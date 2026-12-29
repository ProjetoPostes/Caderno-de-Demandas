import { describe, expect, it } from "bun:test";
import {
  TAMANHO_MAX_AVATAR_BYTES,
  caminhoAvatarUsuario,
  extrairCaminhoAvatar,
  isUrlExternaAvatar,
  validarArquivoAvatar,
} from "./avatarPerfil";

describe("avatarPerfil", () => {
  it("aceita JPG, PNG e WebP até 5 MB", () => {
    expect(validarArquivoAvatar({ type: "image/jpeg", size: 1024 })).toBeNull();
    expect(validarArquivoAvatar({ type: "image/png", size: TAMANHO_MAX_AVATAR_BYTES })).toBeNull();
    expect(validarArquivoAvatar({ type: "image/webp", size: 500_000 })).toBeNull();
  });

  it("rejeita imagem acima de 5 MB", () => {
    expect(validarArquivoAvatar({ type: "image/jpeg", size: TAMANHO_MAX_AVATAR_BYTES + 1 })).toContain("5 MB");
  });

  it("rejeita formato não permitido ou arquivo vazio", () => {
    expect(validarArquivoAvatar({ type: "image/gif", size: 1000 })).toContain("JPG, PNG ou WebP");
    expect(validarArquivoAvatar({ type: "image/png", size: 0 })).toContain("vazio");
  });

  it("gera caminho na pasta do próprio usuário com extensão correta", () => {
    expect(caminhoAvatarUsuario("user-123", "image/jpeg", 1700000000000)).toBe("user-123/avatar-1700000000000.jpg");
    expect(caminhoAvatarUsuario("user-123", "image/png", 1700000000000)).toBe("user-123/avatar-1700000000000.png");
    expect(caminhoAvatarUsuario("user-123", "image/webp", 1700000000000)).toBe("user-123/avatar-1700000000000.webp");
  });

  it("diferencia caminho do bucket privado de URL externa", () => {
    expect(extrairCaminhoAvatar("user-123/avatar-1.jpg")).toBe("user-123/avatar-1.jpg");
    expect(extrairCaminhoAvatar("https://exemplo.com/foto.png")).toBeNull();
    expect(isUrlExternaAvatar("https://exemplo.com/foto.png")).toBe(true);
    expect(extrairCaminhoAvatar(null)).toBeNull();
  });
});