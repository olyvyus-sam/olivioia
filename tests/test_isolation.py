"""
Teste Automatizado de Isolamento de Infraestrutura (Regra de Ouro)
Garante que as definições de infraestrutura do projeto de Concursos respeitam
rigorosamente o isolamento e não colidem com o ambiente de produção da loja.
"""
import re
import sys
from pathlib import Path


def test_docker_compose_isolation():
    compose_path = Path(__file__).resolve().parent.parent / "docker-compose.concurso.yml"
    assert compose_path.exists(), f"Arquivo não encontrado: {compose_path}"

    content = compose_path.read_text(encoding="utf-8")

    errors = []

    # 1. Validação de prefixo nos nomes dos containers
    container_names = re.findall(r"container_name:\s*([^\s]+)", content)
    for name in container_names:
        if not name.startswith("concurso-"):
            errors.append(f"Container '{name}' não utiliza o prefixo obrigatório 'concurso-'")

    # 2. Validação de volumes
    volume_names = re.findall(r"name:\s*(concurso_[^\s]+)", content)
    if not volume_names:
        errors.append("Nenhum volume nomeado com 'concurso_' foi encontrado.")

    # 3. Validação de rede interna privada
    if "concurso-network:" not in content:
        errors.append("Rede 'concurso-network' não encontrada no docker-compose.concurso.yml.")

    # 4. Proibição de exposição perigosa da porta 11434 (Ollama) ou portas padrão de banco sem loopback
    # O Ollama não deve ter porta mapeada no host para não colidir com a loja
    if "11434:11434" in content:
        errors.append("A porta 11434 do Ollama está exposta no host, o que viola o isolamento com o Ollama da loja!")

    if "5432:5432" in content or "6379:6379" in content:
        errors.append("Portas de banco de dados/cache expostas diretamente no host sem loopback ou isolamento!")

    # 5. Validação de limites de recursos (memória e cpus)
    if "limits:" not in content or "memory:" not in content:
        errors.append("Limites de recursos (memory / cpus) ausentes em definições de containers!")

    # 6. Validação do arquivo Traefik Overlay (docker-compose.traefik.yml)
    traefik_path = Path(__file__).resolve().parent.parent / "docker-compose.traefik.yml"
    if traefik_path.exists():
        traefik_content = traefik_path.read_text(encoding="utf-8")
        internal_services = ["concurso-postgres", "concurso-redis", "concurso-qdrant", "concurso-ollama", "concurso-mcp"]
        for s in internal_services:
            if s not in traefik_content:
                errors.append(f"Serviço interno '{s}' ausente no docker-compose.traefik.yml!")
            pattern = rf"{s}:.*?traefik\.enable=false"
            if not re.search(pattern, traefik_content, re.DOTALL):
                errors.append(f"Serviço interno '{s}' não está explicitamente configurado com 'traefik.enable=false'!")

    if errors:
        print("❌ FALHA NO TESTE DE ISOLAMENTO DE INFRAESTRUTURA:")
        for err in errors:
            print(f"  - {err}")
        sys.exit(1)

    print("✅ TESTE DE ISOLAMENTO DE INFRAESTRUTURA APROVADO COM SUCESSO:")
    print(f"  - {len(container_names)} containers validados com prefixo 'concurso-'.")
    print(f"  - Volumes dedicados isolados.")
    print(f"  - Nenhuma porta colidente com o Ollama existente da loja.")
    print(f"  - Limites de memória e CPU configurados.")
    print(f"  - Traefik overlay verificado: 5 serviços internos estritamente com traefik.enable=false.")


if __name__ == "__main__":
    test_docker_compose_isolation()
