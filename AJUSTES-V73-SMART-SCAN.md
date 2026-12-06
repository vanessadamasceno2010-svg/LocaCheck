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
