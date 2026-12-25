# Delta: interface (change selectable-themes)

## MODIFIED Requirements

### Requirement: Aparência clara e escura conforme o dispositivo [MVP]

O sistema SHALL ter duas aparências, “Obsidiana & champanhe” (escura) e “Galeria de colecionador”
(clara), com o mesmo conteúdo e as mesmas ações, e usar a que corresponde à preferência do dispositivo.
WHEN a conta escolheu um tema fixo (REQ-THE-02), THEN ele vence a preferência do dispositivo nas telas com
login e na consulta sem internet.
As imagens oficiais das cartas SHALL aparecer iguais nas duas, sem filtro de cor. A cor de destaque
SHALL ficar restrita a foco, seleção e ação principal.

- **ID:** REQ-IFC-05
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Dispositivo no modo escuro

- **Dado** um dispositivo configurado para o modo escuro e uma conta sem tema fixo escolhido
- **Quando** o usuário abre qualquer tela do app, inclusive a de consulta sem internet
- **Então** a tela inteira usa “Obsidiana & champanhe”

#### Scenario: Dispositivo no modo claro

- **Dado** um dispositivo configurado para o modo claro e uma conta sem tema fixo escolhido
- **Quando** o usuário abre a mesma tela
- **Então** a tela inteira usa “Galeria de colecionador”, com o mesmo conteúdo e as mesmas ações

#### Scenario: Tema fixo diferente do dispositivo

- **Dado** um dispositivo no modo claro e uma conta que escolheu “Obsidiana & champanhe”
- **Quando** o usuário abre a coleção e, depois, a página de entrar
- **Então** a coleção usa “Obsidiana & champanhe”, e a página pública segue o dispositivo
