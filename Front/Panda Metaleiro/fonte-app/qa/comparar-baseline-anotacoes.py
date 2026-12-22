"""Compara a suite anterior sem alterar o checkout ou as alteracoes staged do usuario."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

root=Path(__file__).resolve().parents[1]
baseline=Path(tempfile.mkdtemp(prefix='Maestro-Front-Baseline-'))
for folder in ('src','testes','public','vendor'):
    shutil.copytree(root/folder,baseline/folder)
for name in ('package.json','tsconfig.json','vitest.config.ts','vite.config.ts','v1.json','v1.validonce-demo.json'):
    shutil.copy2(root/name,baseline/name)
# O index conserva o trabalho preexistente, ainda nao commitado, do usuario.
for name in ('src/modulos/mochila/abas/AnotacaoTab.tsx','vitest.config.ts','vite.config.ts'):
    original=subprocess.check_output(['git','show',':Front/Panda Metaleiro/fonte-app/'+name],cwd=root)
    (baseline/name).write_bytes(original)
subprocess.run(['powershell.exe','-NoProfile','-Command',f"New-Item -ItemType Junction -Path '{baseline / 'node_modules'}' -Target '{root / 'node_modules'}' | Out-Null"],check=True)
out=root/'evidencias/anotacoes-etapa3/baseline.json'
result=subprocess.run(['node',str(root/'node_modules/vitest/vitest.mjs'),'run','--maxWorkers=1','--exclude','testes/anotacoes-pessoais.test.tsx','--reporter=json','--outputFile='+str(out)],cwd=baseline,capture_output=True)
(root/'evidencias/anotacoes-etapa3/baseline-execucao.txt').write_bytes(result.stdout+result.stderr)
data=json.loads(out.read_text(encoding='utf-8'))
print(json.dumps(dict(total=data['numTotalTests'],aprovados=data['numPassedTests'],falhas=data['numFailedTests'],pasta=str(baseline))))
