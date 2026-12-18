// Gerado por qa/preparar-contrato-estudo.cjs; nao editar.
export const rotasEstudo = [
  {
    "metodo": "GET",
    "rota": "/api/v1/anotacoes",
    "client": "UEA01ListarAnotacoes"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/anotacoes",
    "client": "UEA03CriarAnotacao"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/anotacoes/{id}",
    "client": "UEA02ObterAnotacao"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/anotacoes/{id}",
    "client": "UEA04EditarAnotacao"
  },
  {
    "metodo": "DELETE",
    "rota": "/api/v1/anotacoes/{id}",
    "client": "UEA06ExcluirAnotacao"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/anotacoes/{id}/arquivamento",
    "client": "UEA05ArquivarAnotacao"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/catalogos/instrumentos",
    "client": "UEC01ListarInstrumentos"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/catalogos/estilos-musicais",
    "client": "UEC02ListarEstilosMusicais"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/catalogos/categorias-exercicio",
    "client": "UEC03ListarCategoriasExercicio"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/catalogos/tipos-conteudo",
    "client": "UEC04ListarTiposConteudo"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/catalogos/tipos-plano",
    "client": "UEC05ListarTiposPlano"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/exercicios",
    "client": "UEE01ListarExercicios"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/exercicios",
    "client": "UEE05CriarExercicio"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/exercicios/{id}",
    "client": "UEE02ObterExercicio"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/exercicios/{id}",
    "client": "UEE06EditarExercicio"
  },
  {
    "metodo": "DELETE",
    "rota": "/api/v1/exercicios/{id}",
    "client": "UEE09ExcluirExercicio"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/exercicios/{id}/conteudos",
    "client": "UEE03ListarConteudos"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/exercicios/{id}/conteudos",
    "client": "UEE10AdicionarConteudo"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/exercicios/{id}/conteudos/{conteudoId}",
    "client": "UEE04ObterConteudo"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/exercicios/{id}/conteudos/{conteudoId}",
    "client": "UEE11EditarConteudo"
  },
  {
    "metodo": "DELETE",
    "rota": "/api/v1/exercicios/{id}/conteudos/{conteudoId}",
    "client": "UEE12ExcluirConteudo"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/exercicios/{id}/copias",
    "client": "UEE07CopiarExercicio"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/exercicios/{id}/disponibilidade",
    "client": "UEE08DisponibilidadeExercicio"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/exercicios/{id}/conteudos/ordenacao",
    "client": "UEE13OrdenarConteudos"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/exercicios/{id}/instrumentos",
    "client": "UEE14SubstituirInstrumentos"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/exercicios/{id}/estilos-musicais",
    "client": "UEE15SubstituirEstilos"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/admin/exercicios",
    "client": "UEE16CriarExercicioOficial"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/planos-estudo",
    "client": "UEP01ListarPlanos"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/planos-estudo",
    "client": "UEP03Criar"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/planos-estudo/{id}",
    "client": "UEP02ObterPlano"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/planos-estudo/{id}",
    "client": "UEP04Editar"
  },
  {
    "metodo": "DELETE",
    "rota": "/api/v1/planos-estudo/{id}",
    "client": "UEP07Excluir"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/planos-estudo/{id}/atividades",
    "client": "UEP08ListarAtividades"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/planos-estudo/{id}/atividades",
    "client": "UEP10AdicionarAtividade"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/planos-estudo/{id}/atividades/{atividadeId}",
    "client": "UEP09ObterAtividade"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/planos-estudo/{id}/atividades/{atividadeId}",
    "client": "UEP11EditarAtividade"
  },
  {
    "metodo": "DELETE",
    "rota": "/api/v1/planos-estudo/{id}/atividades/{atividadeId}",
    "client": "UEP12ExcluirAtividade"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/planos-estudo/{id}/agenda",
    "client": "UEP16ListarAgenda"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/planos-estudo/{id}/agenda",
    "client": "UEP17AdicionarAgenda"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/planos-estudo/{id}/disponibilidade",
    "client": "UEP05Disponibilidade"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/planos-estudo/{id}/arquivamento",
    "client": "UEP06Arquivar"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/planos-estudo/{id}/atividades/ordenacao",
    "client": "UEP13Ordenar"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/planos-estudo/{id}/instrumentos",
    "client": "UEP14Instrumentos"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/planos-estudo/{id}/estilos-musicais",
    "client": "UEP15Estilos"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/planos-estudo/{id}/agenda/{agendaId}",
    "client": "UEP18EditarAgenda"
  },
  {
    "metodo": "DELETE",
    "rota": "/api/v1/planos-estudo/{id}/agenda/{agendaId}",
    "client": "UEP19ExcluirAgenda"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/estudos/calendario",
    "client": "UES01Calendario"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/planos-estudo/{id}/sessoes",
    "client": "UES02HistoricoPlano"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/planos-estudo/{id}/sessoes",
    "client": "UES04Materializar"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/sessoes-estudo",
    "client": "UES03HistoricoGeral"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/sessoes-estudo/{id}",
    "client": "UES05ObterSessao"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/sessoes-estudo/{id}/inicio",
    "client": "UES06IniciarSessao"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/sessoes-estudo/{id}/atividades",
    "client": "UES07Checklist"
  },
  {
    "metodo": "PUT",
    "rota": "/api/v1/sessoes-estudo/{id}/atividades/{atividadeId}/conclusao",
    "client": "UES08Conclusao"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/sessoes-estudo/{id}/atividades/{atividadeId}/medicao",
    "client": "UES09Medicao"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/sessoes-estudo/{id}/progresso",
    "client": "UES10Progresso"
  },
  {
    "metodo": "POST",
    "rota": "/api/v1/usuarios/me/provisionar",
    "client": "UEU01ProvisionarPerfil"
  },
  {
    "metodo": "GET",
    "rota": "/api/v1/usuarios/me",
    "client": "UEU02ObterPerfil"
  },
  {
    "metodo": "PATCH",
    "rota": "/api/v1/usuarios/me",
    "client": "UEU03AtualizarPerfil"
  }
] as const;
