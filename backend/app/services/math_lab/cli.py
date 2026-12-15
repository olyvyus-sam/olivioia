"""Interactive entry point. The API key is read with no echo and kept in memory only."""
from __future__ import annotations

import asyncio
import getpass
import os
from pathlib import Path

from .budget import BudgetLedger
from .config import GroqMathLabConfig, MathLabPolicyError
from .experiment import run_experiment
from .provider import GroqMathProvider, ProviderFailure


async def _main() -> int:
    try:
        config = GroqMathLabConfig.from_env()
        config.validate_for_run(free_tier_confirmed=False)
    except MathLabPolicyError as exc:
        print(f"Laboratório bloqueado: {exc}")
        return 2
    tier = input("Confirme que a conta Groq exibida no Console está no plano Free. Digite FREE: ").strip()
    if tier != "FREE":
        print("Execução cancelada; nenhuma requisição foi feita.")
        return 2
    # getpass prevents terminal echo and shell history; value is never persisted or printed.
    key = getpass.getpass("Nova chave dedicada de homologação Groq (entrada oculta): ")
    if not key:
        print("Credencial ausente; nenhuma requisição foi feita.")
        return 2
    config.validate_for_run(free_tier_confirmed=True)
    ledger = BudgetLedger(config)
    output_path = Path(os.getenv("MATH01_RESULTS_PATH", "/tmp/moy-math-groq-lab/MATH_01_RESULTADOS.json"))
    try:
        async with GroqMathProvider(api_key=key, config=config, ledger=ledger,
                                    free_tier_confirmed=True) as provider:
            summary = await run_experiment(provider, output_path)
    except ProviderFailure as exc:
        print(f"Execução interrompida: {exc.code} — {exc}")
        return 1
    finally:
        key = ""
    print(f"Experimento finalizado; arquivo sanitizado: {output_path}")
    print(f"Resumo: tentadas={summary['questions_attempted']}, chamadas={summary['api_calls']}, "
          f"tokens observados={summary['observed_prompt_tokens'] + summary['observed_completion_tokens']}")
    return 0


def main() -> None:
    raise SystemExit(asyncio.run(_main()))


if __name__ == "__main__":
    main()
