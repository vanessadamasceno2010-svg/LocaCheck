# PROMPT MESTRE — LOCACHECK V73 / SMART SCAN CNH

Continue o projeto LocaCheck a partir da V73, candidata à homologação. Preserve todos os requisitos e funcionalidades V72 abaixo. É uma aplicação React/Vite + Supabase para locadoras de motos. O recurso **Meu Site** permite que cada usuário elegível mantenha um site público multiempresa em `/site/{slug}`.

## Regras que não podem ser quebradas
- Um site por usuário; arquitetura multitenant, sem deploy/Supabase separado por locadora.
- Benefício ativo por compra elegível nos últimos 30 dias OU liberação administrativa ativa; banco/RPC/RLS é autoridade.
- Expiração não apaga dados.
- Site público só mostra site publicado, não suspenso e com benefício ativo.
- Não alterar pagamentos/PushinPay sem necessidade.
- Site público deve permanecer dinâmico por slug.

## Banco/migrações relevantes
- V62: `rental_sites`, `rental_site_motorcycles`, RPCs/RLS de benefício/publicação.
- V66: `rental_site_access_grants` e RPCs administrativas.
- V67: bucket/policies `rental-sites`.
- V68: correções de benefício/Storage.
- V71: adiciona à frota `model_year`, `engine_cc`, `deposit`. Se ainda não aplicada, executar `MIGRACAO-V71-FROTA-2-0.sql`.
- V72 NÃO exige nova migração.

## Arquivos principais
- `src/App.jsx`
- `src/App.css`
- `src/MyRentalSiteModal.jsx`
- `src/PublicRentalSitePage.jsx`
- `src/services/rentalSiteService.js`

## Estado V72
### Logo/imagens
Foi corrigido um bug em `updateMyRentalSite`: `logo_url` e `hero_image_url` agora pertencem à allowlist de campos atualizáveis. Antes o upload ocorria, mas a URL era descartada pelo serviço. O site público já consulta `logo_url` e agora a logo persistida aparece no header e footer.

### Frota
Interface de cadastro:
- Marca/Modelo (campo `name`)
- Ano (`model_year`)
- Cilindrada (`engine_cc`)
- Caução (`deposit`)
- Diária
- Semanal
- Mensal
- Descrição
- Disponível para locação
- Mostrar no site
- Foto

Categoria e Ordem foram removidos da interface. Os campos antigos podem continuar no banco por compatibilidade, mas não devem reaparecer na UI sem decisão explícita.

Descrição padrão de nova moto:
`Partida elétrica, injeção eletrônica, seguro, freio a disco, revisada.`

Os controles Disponível/Mostrar no site são responsivos. O botão Editar do card do painel é compacto.

### Site público / cards
`getPublicRentalSite()` agora inclui `model_year`, `engine_cc`, `deposit` na consulta pública de motos. Cards mostram Marca/Modelo, Ano, Cilindrada, Caução, descrição, preços disponíveis, disponibilidade e CTA inteligente de WhatsApp. Categoria não aparece. Cards foram compactados em desktop/mobile.

### CTA WhatsApp
O formulário mostra prefixo fixo `+55`. O usuário digita apenas DDD + número. Antes de persistir, o frontend normaliza para `55 + DDD + número`. Links públicos continuam protegidos contra duplicação de 55.

### Prévia mobile
Botão externo continua `Prévia em tempo real`. Ao abrir a prévia, o cabeçalho interno não repete “PRÉVIA EM TEMPO REAL” nem “Veja o site enquanto edita”. O botão `Voltar ao editor` é compacto, com seta, e adaptado ao mobile.

### Paleta pública
A página pública deve respeitar `primary_color` e `secondary_color`. Áreas que antes tinham azul fixo (seção de motoristas, badges, fundos suaves, bordas, CTA secundário, footer etc.) agora derivam da paleta com `color-mix`. Branco/cinzas neutros podem permanecer para contraste e legibilidade.

### Layout mobile do Meu Site
A V71 já tornou visíveis no mobile: Voltar, Compartilhar e Abrir site. Preservar isso.

## Validação
O ambiente de entrega não possui `vite` executável; `npm run build` retorna `vite: not found`. Antes de produção rodar:
`npm ci`
`npm run build`
Corrigir apenas erros reais encontrados sem desfazer regras acima.

## Próximo passo sugerido
Após validar V72 em desktop/mobile, evoluir para conteúdo gerenciável (Benefícios, Requisitos e FAQ) e refinamentos finais de SEO/compartilhamento. Ao terminar qualquer nova etapa, gerar novo Prompt Mestre autocontido.

## Complemento obrigatório V73
# LocaCheck V73 — Smart Scan CNH (candidato à homologação)

Base: ZIP V72 recebido. Hospedagem, Supabase, PushinPay, BigDataCorp, Meu Site e Frota permanecem inalterados. Não há migração SQL nova. O scanner é restrito à consulta interna, para contas que passam na verificação de segurança já existente. A leitura não gasta créditos; clicar em Buscar usa o fluxo anterior (1 crédito, conforme regras existentes). Nenhuma consulta externa é disparada pelo scanner.

## Instalação
1. Crie uma branch `v73-smart-scan` a partir da versão atualmente homologada no GitHub. Confirme que ela corresponde à V72 enviada.
2. Extraia `LocaCheck-V73-PATCH.zip` sobre a raiz dessa cópia; preserve os demais arquivos. Os arquivos do ZIP completo também podem ser usados como cópia de trabalho, mas prefira o patch para não sobrescrever mudanças recentes. Não envie `.env` ou chaves privadas.
3. Faça commit da atualização na branch e use a implantação Preview da Vercel. Mantenha as variáveis já configuradas; não altere a produção nem o banco.
4. O build existente executa `npm run build`. O novo `prebuild` instala as três dependências OCR em `tools/ocr` (versões diretas fixas), copia os arquivos para `public/ocr` e então o Vite gera o dist. Isso preserva o package-lock principal. O lock secundário ainda precisa ser gerado e versionado em ambiente com acesso npm (`npm install --prefix tools/ocr --ignore-scripts`); antes da publicação final, revisar e fixar as dependências transitivas.
5. Confirme que o build passou e que as URLs `/ocr/tesseract.min.js`, `/ocr/worker.min.js` e `/ocr/lang/por.traineddata.gz` retornam arquivos estáticos, não HTML. Verifique também o carregamento do núcleo WASM em `/ocr/core/` no navegador.
6. Teste em Preview com uma conta autorizada de teste e uma imagem sintética (sem documentos reais). Não gaste créditos reais nem dispare consultas externas em teste. Só faça merge após homologação.

## Como usar
Realizar consulta > Consulta Interna > Fotografar CNH ou Galeria. Selecione JPG, PNG ou WebP (até 12 MB), com boa iluminação e CPF legível. Confira os dígitos, clique Confirmar CPF, depois Buscar. O scanner não envia fotos ou texto OCR a APIs, não persiste imagem, não consulta automaticamente e não verifica autenticidade. O CPF confirmado segue para a consulta existente quando o usuário clicar Buscar. Se houver ambiguidade, a leitura não preenche nada; digite manualmente. Nome e outros campos não são extraídos para evitar coleta desnecessária. HEIC/PDF não suportados diretamente.

## Validação feita
- 7 testes unitários de extração CPF passaram (`npm run test:ocr`).
- Sintaxe dos módulos JS/JSX conferida via TypeScript transpileModule e node --check.
- Registro npm inacessível neste ambiente (EAI_AGAIN); não foi possível baixar o motor, compilar o aplicativo nem executar OCR de imagem real em navegador. Não é versão homologada.
- Não foi feito deploy, nem acesso a dados reais, nem testes de Supabase/PushinPay.

## Checklist de homologação
- Build/arquivos estáticos; Chrome desktop, Android e Safari iPhone; câmera, galeria, cancelamento, falha de rede e timeout; foto rotacionada/ruim, CPF inválido, mais de um candidato; campo manual permanece disponível.
- Verificar no painel Network do navegador que nenhuma foto ou texto OCR sai do dispositivo; apenas arquivos estáticos do OCR são baixados.
- Verificar bloqueio de conta, e-mail não confirmado, perfil incompleto, créditos insuficientes, consulta interna e externa manuais, logout e mudança de modo. Confirmar que somente o clique Buscar consome o crédito aplicável.
- Revisar regressões de Meu Site, Frota, pagamentos e admin. Android Capacitor existente aponta para a Vercel; não foi gerado APK.
- Antes de produção, auditar políticas de documentos existentes (os termos descrevem bucket público), RLS, tratamento de falhas no limite anti-abuso (frontend atual prossegue se a pré-verificação falhar; conferir RPC) e requisitos LGPD/CDC. Não utilizar fotos CNH como comprovantes públicos.

## Rollback
Reverter o commit V73 ou promover o deploy anterior da Vercel. Não há alteração de dados ou schema causada pela V73. O dist e os assets Android legados do ZIP original não foram reconstruídos; não publicar esses arquivos antigos manualmente.
