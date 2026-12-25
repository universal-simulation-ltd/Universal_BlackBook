import type { Article } from './types'

const articles: Article[] = [
  {
    id: 'what-is-a-csv-file',
    title: 'O que é um arquivo CSV?',
    summary: 'O arquivo de texto simples, em forma de planilha, que o BlackBook usa para importar e exportar.',
    group: 'O básico',
    body: `CSV quer dizer "comma-separated values", ou seja, "valores separados por vírgulas". É praticamente a forma mais simples de guardar uma tabela: um arquivo de texto em que cada linha é uma linha da tabela e as vírgulas separam as colunas.

Uma agenda minúscula em formato CSV fica assim em um editor de texto:

- Name,Email,Phone
- Sam Okonkwo,sam@example.com,07700 900123
- Priya Shah,priya@example.com,

A primeira linha traz os nomes das colunas. Cada linha seguinte é uma pessoa. Se não há nada entre duas vírgulas, aquela célula está vazia. Se um valor tiver uma vírgula própria, ele fica entre aspas duplas para não ser confundido com o início de uma nova coluna.

## Por que é útil

- **Quase tudo consegue ler.** Excel, Numbers, Google Sheets e LibreOffice abrem arquivos CSV como planilha, e a maioria das agendas consegue exportar um.
- **Uma pessoa consegue ler.** Não há formatação escondida: você pode abrir o arquivo e ver exatamente o que ele contém.
- **Não prende você a nada.** Uma exportação CSV é sua para guardar, mover ou abrir em outro lugar, com ou sem o BlackBook.

## O que ele não faz

Um arquivo CSV guarda apenas texto. Não tem imagens, senha nem criptografia, então qualquer pessoa que obtenha o arquivo pode ler cada nome, número e anotação. Guarde as exportações em um lugar de confiança e apague as cópias de que não precisa mais.

## Datas e planilhas

Programas de planilha às vezes mudam o formato do que abrem, transformando um aniversário ou um número de telefone longo em outra coisa. Se você editar uma exportação em uma planilha antes de importá-la de novo, confira essas colunas antes de salvar.`,
  },
  {
    id: 'where-your-book-lives',
    title: 'Onde sua agenda fica guardada',
    summary: 'Neste aparelho, sem precisar de conta, e o que isso significa para você.',
    group: 'O básico',
    body: `O BlackBook guarda sua agenda no aparelho que você está usando. No navegador, ela fica no armazenamento que esse navegador reserva para este site; no aplicativo do celular, fica no armazenamento do próprio aplicativo. Nada sobre as pessoas da sua agenda é enviado a lugar nenhum, a menos que você faça login, o que liga o backup on-line.

Você não precisa de conta para usar o BlackBook. Tudo funciona sem fazer login.

## O que isso significa na prática

- **Cada aparelho tem sua própria agenda.** Pessoas adicionadas no notebook não aparecem sozinhos no celular. É o backup on-line que junta tudo. Um arquivo de backup é o jeito de levá-los de um para o outro.
- **Limpar o navegador pode apagar a agenda.** Apagar os dados ou o histórico deste site, usar uma janela anônima ou desinstalar o aplicativo remove a agenda guardada ali.
- **Os contatos do aparelho são separados.** O BlackBook não adiciona nada, não altera e não sincroniza com a agenda embutida do seu celular.

## Tendo uma cópia

Como a agenda do seu aparelho pode ser a única cópia, vale a pena ter outra:

1. Faça login com seu Universal ID. O backup on-line criptografado começa sozinho.
2. Salve um arquivo de backup de vez em quando (Ajustar, depois Backup e exportar no aplicativo do celular; Ações, depois Avançado, depois Backup e exportar no site) e guarde em um lugar seguro. Ele tem tudo, inclusive as tarefas, e pode ter senha.
3. Ou exporte um arquivo CSV, que qualquer planilha ou agenda consegue ler, mas que deixa as tarefas de fora.

## Ajustar este app

As escolhas sobre a aparência e o comportamento do aplicativo neste aparelho, como quais abas aparecem, ficam guardadas neste aparelho. Um arquivo de backup também as leva, mas só Substituir tudo as traz de volta.`,
  },
  {
    id: 'importing-and-exporting',
    title: 'Colocando contatos para dentro e para fora',
    summary: 'Um só Importar para pessoas, notas, tarefas e backups, e uma exportação CSV.',
    group: 'Como funciona',
    body: `## Uma porta para entrar, uma para sair

Tudo o que entra no BlackBook passa por **Importar**: Ajustar, depois Importar no aplicativo do celular, ou Ações, depois Avançado, depois Importar no site. Há cinco opções:

- **Pessoas**, de um arquivo CSV ou vCard e, no aplicativo do celular, dos contatos do próprio celular.
- **Pessoas do OneNote**, uma pessoa para cada página. Veja Traga suas notas do OneNote.
- **Notas**, de arquivos do Word, páginas da web (.html, .htm, .mht), texto simples ou Markdown. Veja Traga suas notas do OneNote.
- **Tarefas**, de uma lista em um arquivo de texto, Markdown, planilha ou calendário (veja abaixo).
- **Restaurar um backup do BlackBook**, que abre um arquivo de backup que você salvou (veja Seu arquivo de backup).

Tudo o que sai fica em **Backup e exportar**: Ajustar, depois Backup e exportar no aplicativo do celular, ou Ações, depois Avançado, depois Backup e exportar no site. Ali você salva um arquivo de backup.

## Exportar

Para levar pessoas para outro programa, exporte-as a partir da própria lista. Com as listas de e-mail ativadas (Ajustar este app), **Exportar CSV** e **Exportar vCard** ficam acima da lista e salvam as pessoas que estão na tela. Ao selecionar pessoas, também aparece **vCard**, só para as escolhidas.

- Um arquivo **CSV** abre em qualquer planilha. Tem colunas para nome, e-mail, etiquetas, anotações, aniversário, telefone, empresa, endereço e para indicar se o aniversário ou o cartão de uma pessoa está oculto.
- Um arquivo **vCard** (.vcf) é o que telefones e programas de e-mail usam para receber contatos.

Nenhum dos dois leva suas tarefas: para uma cópia completa, salve um arquivo de backup (veja Seu arquivo de backup).

Na ordem de aniversários, **Adicionar ao calendário** salva um arquivo de calendário (.ics) com cada aniversário se repetindo todo ano.

## Importar um arquivo CSV ou vCard

Escolha Importar, depois Pessoas. Você pode importar um arquivo CSV ou vCard (.vcf) exportado do BlackBook ou de outra agenda. Você escolhe se quer **adicionar** as pessoas do arquivo à sua agenda ou **substituir** a agenda por elas.

O BlackBook entende os nomes de coluna usados pelo Google Contacts e pelo Outlook. Por exemplo:

- Uma coluna "Categories", "Groups" ou "Labels" é lida como etiquetas.
- "Mobile", "Telephone" ou as colunas numeradas de telefone do Google são lidas como o número de telefone.
- "Organisation" e a coluna de organização do Google são lidas como a empresa.

Linhas sem nome e sem e-mail são ignoradas.

## Aniversários em um arquivo

Os aniversários são aceitos como 1990-06-04, 4 June 1990, June 4 ou --06-04 (um aniversário sem ano). Uma data escrita como 04/06/1990 é recusada de propósito: no Reino Unido é 4 de junho, nos Estados Unidos é 6 de abril, e adivinhar estaria errado para metade dos usuários.

## Dos contatos do seu celular

No aplicativo do celular, você pode escolher uma pessoa dos contatos do celular para preencher um novo cartão ou importar toda a agenda do celular de uma vez com Importar, depois Pessoas. A importação completa pula quem já está na sua agenda, então você pode repeti-la depois sem problema. No Chrome para Android, o seletor de contatos do navegador oferece o mesmo para um nome, um e-mail e um número.

O BlackBook só lê os contatos do celular quando você pede e nunca grava nada neles. A anotação do cartão de contato do celular não é copiada.

## Importar tarefas

Escolha Importar, depois Tarefas, para trazer uma lista que você já mantém em outro lugar. Você pode escolher vários arquivos de uma vez, e cada arquivo é lido no seu aparelho; nada é enviado.

- **Texto e Markdown (.txt, .md).** Uma tarefa por linha. Marcadores e números são retirados, uma caixa marcada ([x]) chega como concluída, e linhas recuadas abaixo de uma tarefa viram os detalhes dela. Títulos de Markdown são nomes de seção, não tarefas, por isso ficam de fora.
- **Planilhas (.csv, .tsv).** As colunas são lidas pelo nome: Title, Task ou Content para a tarefa, Notes ou Description para os detalhes, Due ou Deadline para a data, e Done, Completed ou Status para saber se está concluída. A exportação do Todoist funciona como está; as seções dele ficam de fora.
- **Arquivos de calendário (.ics).** As tarefas do arquivo, com detalhes, prazos e se foram concluídas.

Prazos escritos como 2026-10-25 ou 25 October 2026 são lidos. Uma data escrita como 04/06/2026 fica de fora de propósito, como nos aniversários: a tarefa entra mesmo assim, só que sem data.

Você vê o que foi encontrado antes de qualquer coisa ser adicionada e pode tirar qualquer item deslizando. A importação liga a aba Tarefas, para você ver o que entrou.`,
  },
  {
    id: 'tags-lists-and-hiding',
    title: 'Etiquetas, listas de e-mail e pessoas ocultas',
    summary: 'Formas de organizar sua agenda sem apagar ninguém.',
    group: 'Como funciona',
    body: `## Etiquetas

Etiquetas são rótulos seus, como Família, Trabalho ou Clube do livro. Uma agenda nova começa sem nenhuma, porque a forma de organizar as pessoas é decisão sua. Você pode criar quantas quiser, dar uma cor a cada uma e colocar uma pessoa em quantas etiquetas fizerem sentido. O filtro mostra todos que tenham qualquer uma das etiquetas escolhidas.

## Listas de e-mail

Se você mostrar a aba Envios (o olho dela em Ordem das abas, em **Ajustar este app**), pode manter grupos de pessoas para quem escreve juntas. Uma lista é um tipo de etiqueta. Copiar uma lista gera uma linha de nomes e endereços pronta para colar no campo Para do Gmail, do Outlook ou do Apple Mail. Pessoas sem e-mail ficam de fora, e um endereço repetido entra uma vez só.

## Ocultar alguém da lista

Deslize um cartão para a direita no celular, ou use o botão redondo no canto dele, para tirar alguém da lista principal. A pessoa fica oculta na navegação, nunca na busca: digite o nome e ela aparece, esmaecida, com o mesmo botão para trazê-la de volta. Uma gaveta no fim da lista mostra todos os ocultos.

## Ocultar um lembrete de aniversário

A tela de aniversários mostra todas as pessoas com aniversário registrado, do mais próximo ao mais distante. Você pode ocultar uma pessoa dessa tela sem apagar a data. Ocultar alguém da lista principal e ocultar o aniversário são escolhas independentes.

## Apagar

Apagar sempre pede confirmação e diz quem será apagado. No celular, deslizar um cartão para a esquerda só revela o botão de apagar; o gesto sozinho não apaga nada. Você também pode selecionar várias pessoas para apagar, etiquetar ou ocultar de uma vez.`,
  },
  {
    id: 'the-pin-lock',
    title: 'O que o PIN faz e o que não faz',
    summary: 'Um bloqueio de 4 dígitos no aplicativo, não uma criptografia da agenda.',
    group: 'Privacidade e segurança',
    body: `Você pode definir um PIN de 4 dígitos para que o BlackBook o peça sempre que for iniciado naquele aparelho: depois de ser fechado ou de a página ser recarregada. Voltar a ele vindo de outro app não pede de novo. Ele serve para barrar alguém que pegue seu celular ou computador.

## O que ele protege

- Impede que qualquer pessoa abra o aplicativo neste aparelho sem o PIN.
- Depois de cinco tentativas erradas seguidas, o teclado faz você esperar antes de tentar de novo, e a espera dobra a cada vez.
- O PIN em si nunca é guardado. O BlackBook guarda apenas uma impressão embaralhada dele, que é propositalmente lenta de conferir, o que torna caro tentar adivinhar.
- O bloqueio pertence só a este aparelho e nunca é enviado para a internet.

## O que ele não faz

O PIN bloqueia o aplicativo, não os dados. Sua agenda continua no armazenamento do aparelho exatamente como antes, então ele não substitui o bloqueio de tela e a senha do seu aparelho. Quatro dígitos permitem só 10.000 combinações, pouquíssimo para uma chave de criptografia segura.

## Se você esquecer o PIN

Ninguém pode dizer seu PIN nem tirar o bloqueio por você. A única forma de passar por um PIN esquecido é o botão "Forgotten your PIN?" na tela de bloqueio, que **apaga a agenda deste aparelho** e recomeça do zero, sem bloqueio. É isso que torna seguro oferecê-lo: um estranho poderia esvaziar o aplicativo, mas nunca lê-lo.

Se você usa o backup on-line criptografado, esquecer o PIN é só um incômodo: faça login de novo (e digite a frase secreta do backup, se tiver adicionado uma) e sua agenda volta. Se você tem um arquivo de backup, esquecer o PIN é só um incômodo: depois de recomeçar, escolha Importar, depois Restaurar um backup do BlackBook, selecione o arquivo e sua agenda volta. Sem ele, não há de onde restaurar, então salve um backup antes de definir um PIN.`,
  },
  {
    id: 'encrypted-online-backup',
    title: 'O backup on-line criptografado',
    summary: 'Como sua agenda é criptografada antes de sair do aparelho, quem guarda a chave e o que uma frase secreta acrescenta.',
    group: 'Privacidade e segurança',
    body: `O backup on-line é opcional e precisa de um Universal ID. Fazer login liga o backup (no aplicativo do celular, faça login em Ajustar, depois Conta), e a partir daí o BlackBook guarda uma cópia da sua agenda nos servidores da UNI·SIM, para que ela sobreviva à perda de um aparelho e abra em todo aparelho em que você fizer login. As opções do backup ficam em Backup on-line: Ajustar, depois Conta, depois Backup on-line no aplicativo do celular, ou Ações, depois Avançado, depois Backup on-line no site.

## Criptografado antes de sair

Sua agenda é criptografada no seu aparelho antes de qualquer envio, com **AES-GCM e chave de 256 bits**, um padrão amplamente usado. Quem consegue ler a cópia on-line depende de onde essa chave fica guardada, e quem escolhe é você.

## Sem frase secreta (o padrão)

A chave é aleatória e fica guardada com a sua conta nos servidores da UNI·SIM. É isso que permite que um aparelho novo abra sua agenda só com o login. Só a sua própria conta consegue buscá-la, mas a UNI·SIM **poderia** tecnicamente ler a cópia on-line, como acontece com a maioria dos aplicativos que sincronizam.

## Com uma frase secreta

Marque Proteger com uma frase secreta ao ligar o backup, ou escolha depois Adicionar uma frase secreta em Backup on-line. Aí ninguém além de você consegue ler a cópia on-line, nem a UNI·SIM.

- A chave é gerada a partir da sua frase secreta, usando PBKDF2 com SHA-256 e 600.000 rodadas, o que torna cada tentativa de adivinhá-la lenta e cara, e a chave é retirada do servidor.
- Sua frase secreta nunca sai do seu aparelho. Ela **não** é a senha do seu Universal ID, e mudar essa senha não a afeta.
- Cada um dos seus outros aparelhos pede a frase uma vez.

Isso importa porque as pessoas da sua agenda não se cadastraram em nada. Os nomes, os endereços e suas anotações particulares sobre elas merecem o mesmo cuidado que os seus próprios dados.

## Com frase secreta, não há recuperação

A UNI·SIM então não guarda nenhuma cópia da sua chave e não tem como redefinir sua frase secreta. Se você esquecê-la, ninguém consegue abrir a cópia on-line. A agenda no seu aparelho não é afetada, e é por isso que a cópia on-line é um backup, e não a cópia principal.

## Lembrar um aparelho

Com uma frase secreta, você pode pedir que um aparelho lembre a chave, para não precisar digitar a frase toda vez. A chave é guardada de um jeito que o aplicativo consegue usar, mas não consegue extrair. Sair da conta, ou escolher Esquecer este dispositivo, apaga a chave.

## Mudar ou apagar

Para mudar a frase secreta, ou para escolher Remover a frase secreta, é preciso informar a atual, mesmo em um aparelho que a lembra, e o backup é criptografado de novo em uma única etapa. Remover a frase coloca de volta uma chave aleatória com a sua conta, e seus aparelhos abrem a cópia on-line só fazendo login de novo. Desativar e apagar a cópia on-line apaga completamente a cópia on-line, deixa a agenda do seu aparelho como está e faz com que um novo login nesse aparelho não ligue o backup de novo. Excluir seu Universal ID exclui junto a cópia on-line.

O backup tem um limite de cerca de 2 MB de dados criptografados, o que equivale a muitos milhares de pessoas. Anotações muito longas costumam ser o motivo quando uma agenda chega a esse limite.`,
  },
  {
    id: 'backup-file',
    title: 'Seu arquivo de backup',
    summary: 'Um arquivo com tudo o que está na sua agenda, uma senha opcional e como abri-lo de novo.',
    group: 'Privacidade e segurança',
    body: `Um arquivo de backup é uma cópia completa da sua agenda em um único arquivo. Para salvar um, abra Backup e exportar (Ajustar, depois Backup e exportar no aplicativo do celular; Ações, depois Avançado, depois Backup e exportar no site) e escolha Salvar um backup. No celular, abre-se o menu de compartilhamento para você guardar o arquivo em Arquivos, em um serviço de nuvem ou em um e-mail para você mesmo; no navegador, ele é baixado.

## O que tem nele

- Todas as pessoas, com todos os campos: nome, e-mail, telefone, empresa, endereço, aniversário, anotações, etiquetas, fixados e quem está oculto.
- Suas etiquetas e listas de e-mail.
- Sua lista de tarefas.
- Suas escolhas em Ajustar este app e a visualização com que a lista abre.

Seu PIN não vai no arquivo. O PIN pertence ao aparelho.

## Protegendo com senha

Sua agenda fala de outras pessoas, que nunca se cadastraram em nada, então você pode trancar o arquivo com uma senha. Um backup novo pede uma senha. Escolha Sem criptografia só se quiser um arquivo sem senha.

- O arquivo é criptografado com **AES-GCM e chave de 256 bits**, um padrão amplamente usado.
- A chave é gerada a partir da sua senha com PBKDF2, SHA-256 e 600.000 rodadas, o que torna cada tentativa de adivinhar lenta e cara.
- A senha nunca é guardada nem enviada a lugar nenhum. Ninguém, nem a UNI·SIM, consegue abrir o arquivo sem ela, e não há como redefini-la.

Sem senha, o arquivo é texto simples, como uma exportação CSV: qualquer pessoa que o obtenha consegue lê-lo.

## Abrindo um backup

Escolha Importar, depois Restaurar um backup do BlackBook (Ajustar, depois Importar no aplicativo do celular; Ações, depois Avançado, depois Importar no site). Escolha Abrir um backup e selecione o arquivo, ou arraste-o para a janela no navegador. Se ele tiver senha, ela será pedida. Depois escolha:

- **Adicionar ao que já existe.** Tudo o que já está neste aparelho continua. As pessoas e tarefas do arquivo são adicionadas e, se uma estiver nos dois, fica a cópia editada por último. Quem já está aqui com o mesmo nome e o mesmo e-mail ou telefone não é adicionado duas vezes, e etiquetas com o mesmo nome viram uma só.
- **Substituir tudo.** A agenda deste aparelho é trocada pela do arquivo, depois que você confirma.

O BlackBook confere cada campo de um arquivo antes de usá-lo, então um arquivo danificado ou editado não consegue quebrar o aplicativo.`,
  },
  {
    id: 'using-two-devices',
    title: 'Usando o BlackBook em mais de um aparelho',
    summary: 'Mesclar ao fazer login, salvamento automático e o que acontece quando dois aparelhos discordam.',
    group: 'Privacidade e segurança',
    body: `Com o backup on-line ativado, você pode abrir a mesma agenda no celular, no tablet e no computador. Cada aparelho guarda sua própria cópia, e o backup on-line mantém todas em dia.

## Fazendo login em um aparelho novo

1. Faça login com seu Universal ID (no aplicativo do celular, em Ajustar, depois Conta).
2. Se você protegeu o backup com uma frase secreta, digite-a. Sem ela, basta fazer login.
3. Se este aparelho já tiver pessoas ou tarefas próprios, como os que você adicionou antes de fazer login, o BlackBook os mescla na cópia on-line e a salva na hora. Não há nada para escolher.

Ao mesclar, a cópia on-line é o ponto de partida e as pessoas deste aparelho são adicionadas a ela. Quem já está lá, reconhecido como o mesmo cartão ou pelo mesmo nome com o mesmo e-mail ou telefone, não é adicionado duas vezes. Etiquetas com o mesmo nome viram uma só. Mesclar só adiciona, então alguém que você apagou em outro aparelho pode voltar de um aparelho que ainda o tenha. Para ficar com a cópia on-line exatamente como está, abra Backup on-line (Ajustar, depois Conta, depois Backup on-line no aplicativo do celular; Ações, depois Avançado, depois Backup on-line no site) e escolha Buscar cópia on-line.

## Salvamento

Enquanto o backup está ativo, cada alteração é criptografada e salva on-line poucos segundos depois. O aviso de sincronização ao lado do título mostra que um salvamento está a caminho. Quando você abre o BlackBook em outro aparelho, ele baixa a cópia mais recente.

## Quando dois aparelhos discordam

A cópia on-line é salva como uma agenda inteira. Se dois aparelhos alteraram a agenda desde o último salvamento, o BlackBook não escolhe em silêncio. Ele para e pergunta qual manter: a cópia on-line mais recente ou a versão deste aparelho. A que você não escolher é substituída, então exporte um arquivo CSV antes se estiver em dúvida.

## Depois de mudar a frase secreta

Quando você adiciona ou muda a frase secreta em um aparelho, os outros param de salvar e pedem a frase uma vez. Nada se perde neles, e ao desbloqueá-los eles oferecem mesclar de novo suas pessoas. Um aparelho que ainda tenha a chave antiga não consegue sobrescrever a mudança. Quando você remove a frase secreta, os outros aparelhos voltam a abrir a cópia on-line sozinhos.

## Levando sua agenda sem conta

1. No aparelho que tem sua agenda, salve um arquivo de backup em Backup e exportar. Uma senha é uma boa ideia se o arquivo for passar por e-mail ou por um serviço de nuvem.
2. Coloque o arquivo no outro aparelho, por exemplo com AirDrop, um serviço de nuvem ou e-mail.
3. No outro aparelho, abra o BlackBook, escolha Importar, depois Restaurar um backup do BlackBook, e selecione o arquivo.

Se o outro aparelho for novo, escolha Substituir tudo. Se ele já tiver pessoas próprias, escolha Adicionar ao que já existe e as duas agendas são mescladas.`,
  },
  {
    id: 'notes-from-onenote',
    title: "Traga suas notas do OneNote",
    summary: "Exporte páginas do OneNote e importe-as como notas, ou como pessoas com uma página cada.",
    group: "Como funciona",
    body: `O BlackBook não abre um bloco de anotações do OneNote sozinho, mas lê os arquivos que o OneNote exporta. Tudo é lido no seu aparelho; nada é enviado.

## OneNote para Windows

1. Abra a página ou a seção que você quer trazer.
2. Escolha **Arquivo** ▸ **Exportar**.
3. Em **Exportar Atual**, escolha **Página** ou **Seção**.
4. Em **Selecionar Formato**, escolha **Documento do Word** (.docx), ou **Página da Web de Arquivo Único** (.mht) se o Word não aparecer.
5. Escolha **Exportar** e salve o arquivo.

Um bloco de anotações inteiro não pode ser exportado para o Word: exporte uma seção de cada vez.

## OneNote no Mac ou na web

Segundo a Microsoft, o OneNote para Mac e o OneNote para a web ainda não exportam páginas. Abra o bloco no OneNote para Windows (na web: **Edição** ▸ **Abrir no Aplicativo da Área de Trabalho**) ou copie uma página de cada vez: selecione tudo na página, copie, cole num documento de texto ou do Word e salve.

## Importar no BlackBook

Escolha **Importar** ▸ **Notas**: no aplicativo do celular, Importar fica em **Ajustar**; no site, em **Ações** ▸ **Avançado**. Você pode escolher vários arquivos de uma vez: Word (.docx), páginas da web (.html, .htm, .mht), texto simples (.txt) e Markdown (.md).

- Um arquivo do Word com várias páginas do OneNote vira uma nota por página, separada em cada título de página.
- O título de cada nota é o título da página; senão, o primeiro cabeçalho; senão, o nome do arquivo.
- O texto chega como texto simples: parágrafos e listas são mantidos; formatação, imagens, desenhos e anexos, não.
- Se o OneNote escreveu a data da página sob o título, ela vira a data da nota.

Você vê o que foi encontrado antes de qualquer coisa ser adicionada e pode tirar qualquer item deslizando. A importação liga a aba Notas.

## Uma página por pessoa

Se você mantém uma página para cada pessoa, como numa seção Pessoas, escolha **Importar** ▸ **Pessoas do OneNote**. Cada página vira uma pessoa em Pessoas:

- O título da página é o nome da pessoa, e o texto da página vai para as notas dela.
- A data que o OneNote põe sob o título vira o dia em que a pessoa foi adicionada.
- Quem já está na sua agenda com esse nome mantém o que tem, e a página é acrescentada embaixo das notas. Importar a mesma página de novo não adiciona nada.

Antes de qualquer coisa ser adicionada, você vê todas as páginas e pode tirar deslizando as que não são sobre uma pessoa. Você também escolhe como etiquetá-las:

- **Por seção**: todos os de um arquivo de seção recebem o nome dela como etiqueta, então exportar a seção People - James etiqueta todos com "People - James". Isso exige que o arquivo mantenha o nome que o OneNote lhe deu.
- **Uma etiqueta para todos**: digite uma etiqueta, nova ou que você já tenha.
- **Sem etiqueta**.`,
  },
]

export default articles
