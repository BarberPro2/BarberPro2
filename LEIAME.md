# BarberPro

Site estático (GitHub Pages) com banco e login no Supabase.

## Publicar
1. Envie **todos** os arquivos desta pasta para o repositório, mantendo as pastas `css` e `js`.
2. No Supabase, em **Authentication > URL Configuration**:
   - **Site URL**: o endereço do site, ex. `https://SEUUSUARIO.github.io/SEUREPO/`
   - **Redirect URLs**: adicione `.../login.html` e `.../redefinir.html` (endereço completo).
   Sem isso, o link de confirmação de e-mail e o de "Esqueci a senha" não voltam para o site.
3. Ao mudar `css` ou `js`, troque o `?v=4` nos HTML para o navegador não usar a versão antiga.

## O que mudou
Correções
- Listas e faturamento paravam em 1000 registros (limite do Supabase).
- Remarcar trocava o valor combinado pelo preço atual do serviço.
- Falha ao salvar barbeiro podia apagar os serviços e horários dele (agora tenta devolver os antigos).
- Busca do administrador por "premium", "ativa" etc. mostrava todas as barbearias.
- Conta sem assinatura travava o painel.
- WhatsApp com parênteses/traço era gravado como digitado; agora só os números.
- Link de confirmação de e-mail passa a apontar para o próprio site.
- Clique duplo não envia o formulário duas vezes.

Novidades
- Esqueci a senha (`redefinir.html`).
- Agenda: anterior/hoje/próximo, filtro por barbeiro, total previsto, WhatsApp com lembrete pronto, confirmação antes de cancelar.
- Dashboard: copiar e compartilhar o link.
- Barbeiros: ver e remover folgas.
- Financeiro: total, ticket médio e faturamento por barbeiro no mês.
- Admin: registrar pagamento já renova por 1 mês; vencidas e suspensas aparecem primeiro.
- Painel trava (só abre Meu plano) quando o plano vence ou é suspenso.
- Aviso de plano vencendo, vencido ou suspenso.
- Visual: avisos flutuantes, menu melhor no celular, cores por status, campos com rótulo.
- Ícone e atalho na tela inicial do celular.

## Confira a segurança no Supabase
A chave em `js/config.js` é pública por natureza. Quem protege os dados é o banco (RLS).
O código do banco não veio no zip, então isto **não foi verificado**. Rode no SQL Editor (só leitura):

```sql
-- toda tabela deve estar com rowsecurity = true
select tablename, rowsecurity from pg_tables where schemaname = 'public';

-- quem pode ler e alterar cada tabela
select tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'public' order by 1, 3;

-- o usuário comum NÃO deve conseguir alterar profiles.super_admin
select grantee, privilege_type from information_schema.column_privileges
where table_schema = 'public' and table_name = 'profiles' and column_name = 'super_admin';

-- gatilhos e funções (limite de barbeiros, plano vencido, agendamento público)
select pg_get_functiondef(p.oid) from pg_proc p
where pronamespace = 'public'::regnamespace and prokind = 'f';
```

Pontos a confirmar:
- O dono não consegue alterar a própria assinatura nem inserir pagamentos.
- Plano vencido ou suspenso é bloqueado **no banco**; o aviso na tela é só informativo.
- O bloqueio de relatórios do plano Básico é só na tela.
- A cor e a logo estão liberadas para todos os planos, embora o site anuncie "página personalizada" no Profissional.
