"""Interactive entry point. The API key is read with no echo and kept in memory only."""
from __future__ import annotations

import asyncio
import argparse
import getpass
import json
import os
import sys
from pathlib import Path

from .budget import BudgetLedger
from .config import GroqMathLabConfig, MathLabPolicyError
from .experiment import run_experiment, run_single_question
from .provider import GroqMathProvider, ProviderFailure
from .preflight import run_reference_preflight


def _interactive_terminal_available() -> bool:
    return bool(sys.stdin.isatty() and sys.stdout.isatty())


async def _main(*, check_model_only: bool = False, pilot: bool = False) -> int:
    try:
        config = GroqMathLabConfig.from_env()
        config.validate_static()
    except MathLabPolicyError as exc:
        print(f"Laboratório bloqueado: {exc}")
        return 2
    if not check_model_only and not pilot:
        preflight = run_reference_preflight()
        if not preflight["passed"]:
            print(f"Preflight offline reprovado: {preflight['passed_count']}/20; nenhuma credencial ou rede solicitada.")
            return 2
    if not _interactive_terminal_available():
        print("É necessário um terminal interativo; execução cancelada sem ler credenciais.")
        return 2
    tier = input("Confirme que a conta Groq exibida no Console está no plano Free. Digite FREE: ").strip()
    if tier != "FREE":
        print("Execução cancelada; nenhuma requisição foi feita.")
        return 2
    try:
        config.validate_for_run(free_tier_confirmed=True)
    except MathLabPolicyError as exc:
        print(f"Laboratório bloqueado: {exc}")
        return 2
    # getpass prevents terminal echo and shell history; value is never persisted or printed.
    key = getpass.getpass("Nova chave dedicada de homologação Groq (entrada oculta): ")
    if not key:
        print("Credencial ausente; nenhuma requisição foi feita.")
        return 2
    ledger = BudgetLedger(config)
    output_path = Path(os.getenv("MATH01_RESULTS_PATH", "/tmp/moy-math-groq-lab/MATH_01_RESULTADOS.json"))
    try:
        async with GroqMathProvider(api_key=key, config=config, ledger=ledger,
                                    free_tier_confirmed=True) as provider:
            if check_model_only:
                result = await provider.check_model()
                print(f"Conexão autenticada; modelo={result['model']}; latência_ms={result['latency_ms']:.0f}; "
                      f"limites_observados={result['rate_limits']}")
                return 0
            if pilot:
                pilot_result = await run_single_question(provider, output_path)
                row = pilot_result.get("question", {})
                print(f"Piloto concluído; questões=1; chamadas de inferência=1; "
                      f"tokens={row.get('total_tokens', 'indisponível')}; "
                      f"latência_ms={row.get('latency_ms', pilot_result.get('latency_ms', 0)):.0f}; "
                      f"validação={pilot_result.get('validation_status', row.get('validation_status'))}; "
                      f"rate_limits={row.get('inference_rate_limit_headers', {})}")
                return 0 if pilot_result.get("real_inference_executed") else 1
            summary = await run_experiment(provider, output_path)
    except ProviderFailure as exc:
        print(f"Execução interrompida: {exc.code} — {exc}")
        return 1
    finally:
        key = ""
    print(f"Experimento finalizado; arquivo sanitizado: {output_path}")
    print(f"Resumo: tentadas={summary['questions_attempted']}, chamadas={summary['api_calls']}, "
          f"tokens observados={summary['observed_prompt_tokens'] + summary['observed_completion_tokens']}, "
              f"consumo desconhecido em {summary.get('usage_unknown_requests', 0)} respostas")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Laboratório experimental GroqCloud MATH-01")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check-model-only", action="store_true",
                       help="faz apenas um GET autenticado de disponibilidade; não gera questões")
    modes.add_argument("--pilot", action="store_true",
                       help="faz exatamente uma inferência da questão piloto MATH-01; não executa o corpus")
    modes.add_argument("--preflight-only", action="store_true",
                       help="valida offline as 20 referências; não lê credenciais e não acessa rede")
    args = parser.parse_args()
    if args.preflight_only:
        result = run_reference_preflight()
        print(json.dumps(result, ensure_ascii=False, indent=2))
        raise SystemExit(0 if result["passed"] else 2)
    raise SystemExit(asyncio.run(_main(check_model_only=args.check_model_only, pilot=args.pilot)))


if __name__ == "__main__":
    main()
