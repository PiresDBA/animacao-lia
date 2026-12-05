"""
================================================================================
MANUAL DE USO: EMPACOTADOR DE PROJETO PARA GOOGLE AI STUDIO
================================================================================
1. O QUE FAZ:
   - Varre todas as subpastas do seu projeto local.
   - Ignora pastas pesadas (.venv, node_modules, .git, __pycache__) e arquivos
     binários (vídeos, áudios, imagens, pesos de modelos).
   - Gera um único arquivo 'PROJETO_COMPLETO_AI_STUDIO.txt' com a árvore de
     diretórios e o conteúdo de todos os códigos.

2. COMO USAR NO AI STUDIO:
   - Acesse https://google.com, clique no botão '+' e anexe o arquivo
     'PROJETO_COMPLETO_AI_STUDIO.txt' gerado.
================================================================================
"""

import os
from pathlib import Path

# Pastas que serão ignoradas para não estourar o limite de contexto
PASTAS_IGNORADAS = {
    ".git", ".venv", "venv", "env", "node_modules", "__pycache__",
    ".next", "dist", "build", ".idea", ".vscode", "models", "weights"
}

# Extensões de código e configuração que interessam ao AI Studio
EXTENSOES_PERMITIDAS = {
    ".py", ".js", ".ts", ".jsx", ".tsx", ".html", ".css", ".json",
    ".md", ".txt", ".yaml", ".yml", ".toml", ".sh", ".bat", ".sql"
}

raiz = Path(__file__).resolve().parent
arquivo_saida = raiz / "PROJETO_COMPLETO_AI_STUDIO.txt"

arquivos_incluidos = []

with open(arquivo_saida, "w", encoding="utf-8") as out:
    out.write("=== ESTRUTURA DE ARQUIVOS DO PROJETO ===\n\n")
    
    for dirpath, dirnames, filenames in os.walk(raiz):
        # Filtra pastas ignoradas in-place
        dirnames[:] = [d for d in dirnames if d not in PASTAS_IGNORADAS]
        
        for filename in sorted(filenames):
            caminho_completo = Path(dirpath) / filename
            if caminho_completo == arquivo_saida or filename == Path(__file__).name:
                continue
            if caminho_completo.suffix.lower() in EXTENSOES_PERMITIDAS:
                relativo = caminho_completo.relative_to(raiz)
                arquivos_incluidos.append(relativo)
                out.write(f"- {relativo}\n")

    out.write("\n" + "=" * 60 + "\n=== CONTEÚDO DOS ARQUIVOS ===\n" + "=" * 60 + "\n\n")

    for relativo in arquivos_incluidos:
        caminho_completo = raiz / relativo
        out.write(f"\n--- INÍCIO DO ARQUIVO: {relativo} ---\n")
        try:
            conteudo = caminho_completo.read_text(encoding="utf-8", errors="replace")
            out.write(conteudo)
        except Exception as e:
            out.write(f"[Erro ao ler arquivo: {e}]")
        out.write(f"\n--- FIM DO ARQUIVO: {relativo} ---\n")

tamanho_kb = arquivo_saida.stat().st_size / 1024
print(f"✅ Empacotamento concluído! {len(arquivos_incluidos)} arquivos reunidos.")
print(f"📄 Arquivo gerado: {arquivo_saida.name} ({tamanho_kb:.1f} KB)")
print("🚀 Agora é só anexar esse .txt direto no Google AI Studio!")
